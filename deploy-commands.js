import 'dotenv/config';
import { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error('Faltan DISCORD_TOKEN, CLIENT_ID o GUILD_ID en el archivo .env.');
  process.exit(1);
}

const commands = [
  new SlashCommandBuilder()
    .setName('autoroles')
    .setDescription('Publica el panel de autoroles en este canal.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .toJSON(),
];

const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

try {
  console.log('Registrando el comando /autoroles...');
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
    body: commands,
  });
  console.log('Comando /autoroles registrado correctamente.');
} catch (error) {
  console.error('No se pudo registrar el comando:', error);
  process.exit(1);
}
