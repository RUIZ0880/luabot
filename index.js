import 'dotenv/config';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  PermissionFlagsBits,
  parseEmoji,
} from 'discord.js';

const { DISCORD_TOKEN } = process.env;
const CONFIG_PATH = path.resolve('config.json');
const STATE_DIR = path.resolve('data');
const STATE_PATH = path.join(STATE_DIR, 'autorole-messages.json');

if (!DISCORD_TOKEN) {
  console.error('Falta DISCORD_TOKEN en el archivo .env.');
  process.exit(1);
}

async function loadConfig() {
  const raw = await readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(raw);

  if (!Array.isArray(config.roleMappings) || config.roleMappings.length === 0) {
    throw new Error('Agrega al menos un elemento en roleMappings dentro de config.json.');
  }

  const seenEmojis = new Set();
  for (const [index, mapping] of config.roleMappings.entries()) {
    if (!mapping.emoji || !mapping.roleName || !mapping.displayName) {
      throw new Error(`Revisa emoji, roleName y displayName de la entrada ${index + 1} en config.json.`);
    }

    const emojiKey = normalizedConfiguredEmoji(mapping.emoji);
    if (seenEmojis.has(emojiKey)) {
      throw new Error(`El emoji ${mapping.emoji} está repetido. Cada rol necesita un emoji diferente.`);
    }
    seenEmojis.add(emojiKey);
  }

  return config;
}

async function readState() {
  await mkdir(STATE_DIR, { recursive: true });
  try {
    return JSON.parse(await readFile(STATE_PATH, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

async function saveGuildMessage(guildId, messageInfo) {
  const state = await readState();
  state[guildId] = messageInfo;
  await writeFile(STATE_PATH, JSON.stringify(state, null, 2), 'utf8');
}

function normalizedConfiguredEmoji(value) {
  const parsed = parseEmoji(value);
  return parsed?.id ? `${parsed.name}:${parsed.id}` : value;
}

function normalizedReactionEmoji(emoji) {
  return emoji.id ? `${emoji.name}:${emoji.id}` : emoji.name;
}

async function resolveMappedRole(guild, mapping, knownRoles = null) {
  if (mapping.roleId) {
    const roleById = knownRoles?.get(mapping.roleId)
      ?? await guild.roles.fetch(mapping.roleId).catch(() => null);
    if (roleById) return roleById;
  }

  const roles = knownRoles ?? await guild.roles.fetch();
  return roles.find((role) => role.name === mapping.roleName) ?? null;
}

async function resolveFullReaction(reaction) {
  if (reaction.partial) await reaction.fetch();
  if (reaction.message.partial) await reaction.message.fetch();
  return reaction;
}

async function updateRoleFromReaction(reaction, user, shouldAdd) {
  try {
    if (user.bot) return;

    await resolveFullReaction(reaction);
    const message = reaction.message;
    if (!message.guild || !message.guildId) return;

    const state = await readState();
    const savedMessage = state[message.guildId];
    if (!savedMessage || savedMessage.messageId !== message.id) return;

    const config = await loadConfig();
    const reactionKey = normalizedReactionEmoji(reaction.emoji);
    const mapping = config.roleMappings.find(
      (item) => normalizedConfiguredEmoji(item.emoji) === reactionKey,
    );
    if (!mapping) return;

    const role = await resolveMappedRole(message.guild, mapping);
    if (!role) {
      console.error(`No encontré el rol "${mapping.roleName}". Revisa que el nombre coincida exactamente con Discord.`);
      return;
    }

    const member = await message.guild.members.fetch(user.id);
    if (shouldAdd) {
      if (!member.roles.cache.has(role.id)) {
        await member.roles.add(role, 'Autorol por reacción');
      }
    } else if (member.roles.cache.has(role.id)) {
      await member.roles.remove(role, 'Autorol por quitar reacción');
    }
  } catch (error) {
    console.error('Error procesando una reacción de autorol:', error);
  }
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Bot conectado como ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== 'autoroles') return;

  if (!interaction.inGuild()) {
    await interaction.reply({ content: 'Este comando solo funciona dentro de un servidor.', ephemeral: true });
    return;
  }

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.reply({ content: 'Necesitas el permiso Administrar servidor para usar este comando.', ephemeral: true });
    return;
  }

  const channel = interaction.channel;
  if (!channel?.isTextBased() || !channel.send) {
    await interaction.reply({ content: 'No puedo publicar el embed en este canal.', ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const config = await loadConfig();
    const color = Number.parseInt(String(config.embed?.color ?? '#5865F2').replace('#', ''), 16);
    const guildRoles = await interaction.guild.roles.fetch();
    const resolvedMappings = [];
    const roleLines = [];

    for (const mapping of config.roleMappings) {
      const role = await resolveMappedRole(interaction.guild, mapping, guildRoles);
      if (role) {
        resolvedMappings.push(mapping);
        // La mención muestra el nombre real del rol, incluido su emoji y formato.
        roleLines.push(`<@&${role.id}>`);
      } else {
        roleLines.push(`${mapping.emoji} ${mapping.displayName} · _sin vincular_`);
        console.warn(`Rol no encontrado: "${mapping.roleName}". La reacción ${mapping.emoji} no se añadirá hasta que exista el rol.`);
      }
    }

    const embed = new EmbedBuilder()
      .setTitle(config.embed?.title ?? '✦ Autoroles · .lua ✦')
      .setDescription(config.embed?.description ?? 'Reacciona para obtener tus roles. Quita la reacción para retirarlos.')
      .setColor(Number.isNaN(color) ? 0x9146FF : color)
      .addFields({
        name: '✦ 𝘙𝘖𝘓𝘌𝘚 𝘋𝘐𝘚𝘗𝘖𝘕𝘐𝘉𝘓𝘌𝘚',
        value: roleLines.join('\n'),
        inline: false,
      });

    if (config.embed?.footer) embed.setFooter({ text: config.embed.footer });

    // La imagen se adjunta al mensaje y se muestra como imagen grande del embed.
    const panelMessage = await channel.send({
      embeds: [embed.setImage('attachment://lua.png')],
      files: [{ attachment: path.resolve('lua.png'), name: 'lua.png' }],
      allowedMentions: { parse: [] },
    });

    for (const mapping of resolvedMappings) {
      await panelMessage.react(mapping.emoji);
    }

    await saveGuildMessage(interaction.guildId, {
      channelId: channel.id,
      messageId: panelMessage.id,
    });

    const missingCount = config.roleMappings.length - resolvedMappings.length;
    const missingNote = missingCount > 0
      ? `\n⚠️ ${missingCount} rol(es) no se encontraron por nombre; aparecen como "sin vincular" y no tendrán reacción hasta corregir el nombre en config.json.`
      : '';
    await interaction.editReply(`✅ Panel de autoroles publicado en ${channel}.${missingNote}`);
  } catch (error) {
    console.error('Error creando el panel de autoroles:', error);
    await interaction.editReply(
      '❌ No pude crear el panel. Revisa `config.json`, los emojis y los permisos del bot.',
    );
  }
});

client.on(Events.MessageReactionAdd, (reaction, user) => {
  void updateRoleFromReaction(reaction, user, true);
});

client.on(Events.MessageReactionRemove, (reaction, user) => {
  void updateRoleFromReaction(reaction, user, false);
});

client.login(DISCORD_TOKEN).catch((error) => {
  console.error('No se pudo iniciar sesión con el bot. Revisa el token:', error.message);
  process.exit(1);
});
