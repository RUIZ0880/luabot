# Bot de autoroles para Discord · .lua

Bot con `discord.js` que publica un panel de autoroles mediante `/autoroles`. Cada reacción asigna su rol asociado y, al quitarla, el bot retira ese rol. El embed muestra una lista compacta de menciones de roles y la imagen `lua.png` en grande.

## 1. Requisitos

- Node.js 18 o superior.
- Una aplicación/bot creado en Discord Developer Portal.
- El bot invitado al servidor con los permisos indicados abajo.

## 2. Preparar el bot en Discord

En Discord Developer Portal:

1. Crea una aplicación y entra a **Bot**.
2. Crea el bot y copia su token. No compartas el token con nadie.
3. En **Bot > Privileged Gateway Intents**, activa **Server Members Intent**.
4. En **OAuth2 > URL Generator**, selecciona los scopes `bot` y `applications.commands`.
5. Dale al bot estos permisos: **View Channels**, **Send Messages**, **Embed Links**, **Add Reactions**, **Read Message History** y **Manage Roles**.
6. Invítalo al servidor.

En la lista de roles del servidor, mueve el rol del bot por encima de todos los roles que va a asignar. Discord no permite que un bot administre roles que estén por encima de su rol más alto.

## 3. Instalar

Abre una terminal dentro de esta carpeta y ejecuta:

```bash
npm install
```

Copia `.env.example` y renombra la copia a `.env`. Completa:

- `DISCORD_TOKEN`: token del bot.
- `CLIENT_ID`: Application ID de la aplicación.
- `GUILD_ID`: ID del servidor.

No publiques ni compartas el archivo `.env`.

## 4. Configurar los roles

Edita `config.json`. Cada elemento de `roleMappings` conecta una reacción con un rol:

```json
{
  "emoji": "🎮",
  "roleId": "123456789012345678",
  "roleName": "🎮┃𝘔𝘌𝘕𝘜",
  "displayName": "𝘔𝘌𝘕𝘜"
}
```

- `emoji`: reacción que tendrá que pulsar la persona.
- `roleId`: ID del rol. Es opcional si configuras `roleName`.
- `roleName`: nombre exacto del rol en Discord. Si no hay `roleId`, el bot lo busca por este nombre.
- `displayName`: texto que se muestra si el rol todavía no se encuentra.

Los roles que ya tenían ID conservan ese ID. Para los demás, el bot intenta encontrarlos automáticamente por el nombre exacto que compartiste. Si aparece `sin vincular` en el embed, revisa que `roleName` coincida exactamente con el nombre del rol en tu servidor, incluidos emojis, espacios y caracteres.

**Cada rol necesita un emoji de reacción único.** Como Gay/Lesbiana y Hetero/Hetera venían con emojis repetidos, dejé `🌈` para Gay, `🏳️‍🌈` para Lesbiana, `🚹` para Hetero y `🚺` para Hetera. Puedes cambiarlos, pero no repitas un emoji.

Para copiar un ID, activa **Ajustes de usuario > Avanzado > Modo desarrollador**. Después, haz clic derecho en el rol y selecciona **Copiar ID**.

Puedes cambiar el título, descripción, color y pie del embed desde `config.json`. `lua.png` está incluido y se adjunta automáticamente como imagen grande; no lo muevas ni lo renombres.

## 5. Registrar y ejecutar

Ejecuta estos comandos una vez para registrar el slash command y luego iniciar el bot:

```bash
npm run deploy
npm start
```

En tu servidor, usa `/autoroles` en el canal donde quieras publicar el panel. Solo miembros con **Administrar servidor** pueden ejecutar el comando.

## Notas

- El bot guarda el ID del panel en `data/autorole-messages.json`, así que reconoce las reacciones incluso después de reiniciarse.
- Al publicar un panel nuevo, ese será el panel activo para asignar y retirar roles; el anterior deja de procesarse.
- Las menciones del embed no envían notificaciones a todos los miembros.
- Si un rol no aparece vinculado, el bot no añadirá su reacción hasta que pueda encontrarlo.
- El bot necesita **Manage Roles** y su rol debe estar por encima de los roles que asignará.
