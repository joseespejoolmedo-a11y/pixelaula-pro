# PixelAula Pro para iPad

Aplicación web tipo PWA para anonimizar caras en vídeos escolares desde un iPad Pro.

## Qué hace

- Carga vídeos desde Fotos, Archivos o iCloud Drive.
- Detecta caras automáticamente con MediaPipe Face Detection.
- Pixelado fuerte, difuminado fuerte u óvalo negro.
- Margen de seguridad alrededor de la cara.
- Máscaras manuales con dedo o Apple Pencil.
- Revisión por fotogramas.
- Exportación del vídeo anonimizado.
- Se puede añadir a la pantalla de inicio del iPad.
- El vídeo se procesa localmente en el navegador.

## Archivos

- `index.html`
- `style.css`
- `app.js`
- `manifest.webmanifest`
- `service-worker.js`
- `icon-192.png`
- `icon-512.png`

## Cómo publicarlo en GitHub Pages desde iPad

1. Descomprime el ZIP en la app **Archivos**.
2. Entra en GitHub desde Safari.
3. Crea un repositorio nuevo, por ejemplo: `pixelaula-pro`.
4. Sube todos los archivos de esta carpeta.
5. En el repositorio, entra en:
   - **Settings**
   - **Pages**
   - **Build and deployment**
   - **Source: Deploy from a branch**
   - **Branch: main**
   - **Folder: /root**
6. Guarda.
7. GitHub te dará una URL parecida a:

   `https://TU_USUARIO.github.io/pixelaula-pro/`

## Cómo instalarla en iPad

1. Abre la URL en Safari.
2. Pulsa el botón de compartir.
3. Pulsa **Añadir a pantalla de inicio**.
4. Se abrirá como una app.

## Avisos importantes

- Revisa siempre el vídeo completo antes de enviarlo.
- Para menores, usa intensidad alta y margen alto.
- La detección automática puede fallar con caras pequeñas, laterales, borrosas o tapadas.
- La exportación de vídeo en iPad depende de Safari/iPadOS. Si no mantiene sonido, exporta sin sonido.
- El resultado puede salir en MP4 o WebM según compatibilidad del navegador.
