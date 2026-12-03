# OmniFile

**Un visor y conversor de archivos basado en el navegador, disponible tanto en GitHub Pages como en local.**

OmniFile reúne en una sola web la vista previa de archivos habituales y algunas conversiones sencillas. La interfaz permite elegir entre **español e inglés**; la preferencia se guarda en el navegador.

[English README](README.md) · [Abrir OmniFile en GitHub Pages](https://ericsnet.github.io/OmniFile/)

## Funciones actuales

- Abrir uno o varios archivos del dispositivo mediante el selector de archivos o arrastrar y soltar.
- Previsualizar imágenes, PDF, audio, vídeo, código fuente, subtítulos y formatos de texto habituales.
- Previsualizar DOCX, ODT, RTF, EPUB y FictionBook 2 (`.fb2`); extraer texto de presentaciones PPTX; consultar notebooks Jupyter (`.ipynb`), calendarios ICS, contactos VCF, correos EML y listas M3U/M3U8; formatear XML/XSD/XSL; y consultar hojas XLSX/XLS/ODS.
- Consultar archivos ZIP/CBZ y extraer archivos individuales. Los EPUB se procesan siguiendo el orden de lectura del libro.
- Mostrar letras incrustadas en los metadatos del audio o en archivos `.lrc` asociados, junto con una onda animada que reacciona al sonido.
- Importar archivos desde una URL directa si el servidor remoto permite el acceso entre orígenes (CORS).
- Convertir imágenes entre PNG, JPEG, WebP y PDF.
- Convertir páginas PDF a PNG/JPEG (una imagen por página; los documentos multipágina se agrupan en ZIP) o extraer su texto.
- Convertir audio entre MP3, WAV, FLAC, OGG Vorbis, M4A y WebM (Opus), o extraer la pista de audio de un MP4, con FFmpeg WebAssembly.
- Previsualizar YAML y convertir YAML a JSON; convertir JSON a YAML, además de texto, Markdown, HTML, CSV/TSV, DOCX y hojas de cálculo a formatos compatibles como PDF, HTML, TXT, CSV o JSON.
- Interpretar campos CSV/TSV entrecomillados (incluidos delimitadores dentro de comillas y celdas multilínea), detectar delimitadores CSV habituales y validar registros JSONL/NDJSON línea por línea.
- Renderizar HTML y CSS en marcos aislados: se bloquean los scripts HTML, los formularios, las solicitudes externas y la navegación del marco.
- Ejecutar archivos `.py`/`.pyw` con Pyodide (WebAssembly) en un Web Worker y archivos `.js` en otro Worker sin acceso al DOM. La ejecución es manual y tiene un límite de tiempo.
- Procesar los archivos seleccionados en el navegador; OmniFile no los sube a un servidor propio.
- Usar la misma interfaz en GitHub Pages o servirla desde tu propio equipo.
- Cambiar el idioma de la interfaz entre español e inglés desde el selector superior.

## Usar la versión publicada (GitHub Pages)

1. Abre [OmniFile](https://ericsnet.github.io/OmniFile/).
2. En el selector de idioma de la parte superior, elige **Español** o **English**.
3. Abre archivos locales o importa una URL directa.

La versión de Pages no necesita instalación. Para importar URL, el servidor remoto debe permitir CORS.

## Ejecutar en local

**Requisito:** Python 3.9 o posterior. Solo se usa la biblioteca estándar de Python; no hace falta instalar paquetes con `pip` ni instalar Node.js.

### Windows

1. Descarga el repositorio con **Code → Download ZIP** y descomprime el archivo, o clónalo con Git.
2. Abre la carpeta `OmniFile`.
3. Haz doble clic en `start-local.bat`.
4. Se abrirá el navegador. Si no se abre automáticamente, visita la dirección que aparece en la terminal.
5. Mantén abierta la terminal mientras uses OmniFile. Pulsa `Ctrl+C` para detener el servidor.

### Linux / macOS

1. Descarga o clona el repositorio y abre una terminal en la carpeta `OmniFile`.
2. Ejecuta:

   ```bash
   chmod +x start-local.sh
   ./start-local.sh
   ```

3. Se abrirá el navegador. Si no ocurre, utiliza la dirección que muestra la terminal.
4. Pulsa `Ctrl+C` para detener el servidor.

### Método manual

También puedes ejecutar:

```bash
python run_local.py
```

El servidor escucha únicamente en `127.0.0.1` (tu propio equipo), elige un puerto disponible e intenta abrir el navegador automáticamente. Como alternativa, puedes ejecutar `python -m http.server 8000` y abrir <http://localhost:8000>.

La interfaz y el selector de idioma son los mismos en Pages y en local. La preferencia se guarda en el almacenamiento local del navegador; si este está bloqueado, la selección seguirá funcionando durante la sesión.

## Compatibilidad de formatos

| Función | Compatibilidad actual |
| --- | --- |
| Vista previa de imágenes | Formatos compatibles con el navegador, normalmente PNG, JPEG, GIF, WebP, SVG y AVIF (según el navegador) |
| Conversión de imágenes | PNG, JPEG, WebP y PDF; depende de los codificadores del navegador |
| Conversión de PDF | Páginas PDF a PNG/JPEG y texto PDF a TXT; las imágenes multipágina se agrupan en ZIP |
| Conversión de texto/datos | TXT/Markdown/HTML a PDF/HTML/TXT; JSON ↔ CSV para arrays de objetos y tablas compatibles |
| Documentos y libros electrónicos | Texto de DOCX, ODT, RTF y EPUB; texto de diapositivas PPTX; hojas XLSX/XLS/ODS |
| Calendario, contactos y correo | Eventos ICS, campos VCF y cabeceras/cuerpo básico EML; exportación JSON de ICS/VCF |
| Texto estructurado | Celdas y salidas de texto Jupyter; formato XML/XSD/XSL; extracción de texto RTF y FictionBook |
| Interpretación de código | Vista HTML/CSS aislada; Python mediante Pyodide/WebAssembly; JavaScript mediante un Worker dedicado |
| Datos personales y calendario | Vista de campos principales de archivos `.ics`, `.vcf` y `.eml`; no decodifica adjuntos MIME ni todos los parámetros avanzados |
| XML y RTF | XML/XSD/XSL validado y formateado; extracción básica de texto RTF (no conserva el diseño del documento) |
| YAML | Vista previa mediante parseo a JSON; conversión YAML a JSON y JSON a YAML |
| Archivos comprimidos, libros y listas | ZIP/CBZ con extracción; texto EPUB/FB2; listas M3U/M3U8 con exportación JSON |
| Inspección de archivos `.enc` | Vista hexadecimal y de bytes imprimibles (primeros 512 bytes), metadatos y descarga del original; no descifra el contenido |
| Letras incrustadas en audio | ID3 USLT/SYLT y detección de comentarios LYRICS/UNSYNCEDLYRICS; solo si existen metadatos |
| Imagen a PDF | Sí, mediante jsPDF; la imagen se coloca en una página PDF |
| Vista previa de PDF | Requiere compatibilidad con el visor PDF del navegador |
| Texto y código fuente | TXT, Markdown, JSON/JSONL, YAML, TOML, INI, XML, HTML, CSV/TSV, subtítulos, logs y numerosos lenguajes; vista previa de texto limitada a 2 MB |
| Audio y vídeo | Solo contenedores y códecs compatibles con el navegador |
| Conversión de audio | MP3, WAV, FLAC, OGG Vorbis, M4A (AAC) y WebM (Opus) mediante FFmpeg WebAssembly; cualquier entrada compatible puede convertirse al resto de formatos |
| MP4 a MP3 | Sí: extrae la primera pista de audio con FFmpeg |
| Documentos Office, archivos comprimidos, CAD, 3D y formatos propietarios | **Sin compatibilidad universal**; hacen falta bibliotecas específicas o herramientas externas locales |

«Universal» es el objetivo del proyecto, no una afirmación de que ya pueda abrir cualquier formato. La vista previa PPTX extrae texto de las diapositivas, pero no reproduce diseños, imágenes, transiciones ni animaciones. Los notebooks Jupyter muestran el código de las celdas y las salidas de texto, pero no ejecutan código. XML/XSD/XSL se analizan y formatean como XML. Los notebooks muestran el código y las salidas textuales guardadas, pero nunca ejecutan las celdas. ICS, vCard y EML se muestran como datos estructurados básicos; no se decodifican adjuntos MIME. La conversión RTF es una extracción de texto sencilla y puede perder formato. ODT se procesa extrayendo texto de su XML. `.enc` es una extensión genérica, no un formato de cifrado universal. OmniFile muestra una vista hexadecimal/ASCII de los primeros 512 bytes y los metadatos, pero no descifra el contenido. La extensión del archivo por sí sola no garantiza que pueda decodificarse.

## Seguridad: el código solo se ejecuta en entornos limitados del navegador

OmniFile trata los archivos subidos como datos no confiables. Las vistas previas HTML y CSS se muestran en marcos aislados con los scripts y las solicitudes de red desactivados. Python se ejecuta mediante Pyodide/WebAssembly en un Web Worker dedicado; JavaScript se ejecuta en otro Worker sin acceso al DOM. La ejecución solo comienza al pulsar **Run code** y los Workers se terminan al superar el límite de tiempo. Son entornos de navegador restringidos, no sistemas operativos completos ni Node.js. No permiten acceder a los archivos locales del usuario ni ejecutar programas nativos. Los demás formatos de código siguen siendo texto. El SVG se muestra como texto; DOCX extrae texto sin formato; las hojas de cálculo crean nodos DOM con `textContent`; y los PDF se renderizan en un lienzo. Markdown y el HTML generado desde DOCX se sanitizan antes de utilizarse.

Estas medidas reducen la exposición, pero no constituyen una frontera de seguridad formal ni garantizan que los navegadores, los entornos WebAssembly o los analizadores de terceros estén libres de vulnerabilidades. No ejecutes código de fuentes en las que no confíes.

## Privacidad y límites

- Los archivos seleccionados permanecen en el navegador y no se envían a un backend de OmniFile.
- La importación por URL usa `fetch()`; el servidor remoto debe permitir CORS. Una página web normal no siempre es un enlace directo a un archivo.
- jsPDF, PDF.js, Mammoth, SheetJS, JSZip y Google Fonts pueden cargarse desde CDN externas. El wrapper y el worker de FFmpeg se sirven desde `vendor/ffmpeg` (unos 7 KB); el core de FFmpeg (unos 31 MB) se descarga de jsDelivr en la primera conversión multimedia. Las herramientas correspondientes necesitan conexión a Internet para cargar esas bibliotecas; fallarán si la CDN no está disponible.
- Los archivos o imágenes muy grandes pueden superar los límites de memoria del navegador.
- El navegador exige que selecciones los archivos; OmniFile no puede leer rutas arbitrarias del disco.
- Ejecutar OmniFile en local significa servir la interfaz web desde tu equipo. **Todavía no incluye un backend local de FFmpeg** ni conversión de vídeo como MP4 a MP3, transcodificación de vídeo, compatibilidad completa con Office o formatos CAD/3D.

## Próximos pasos

- [ ] Servicio local opcional de conversión con comprobaciones de compatibilidad
- [x] Conversión de audio con FFmpeg (MP3, WAV, FLAC, OGG, M4A) y extracción de audio de MP4
- [ ] Conversión de vídeo más allá de extraer el audio de MP4
- [ ] Más formatos de documentos y archivos comprimidos
- [ ] Cola de conversiones, progreso, cancelación y descargas por lotes
- [ ] Pruebas de detección de formatos y errores de conversión

## Desarrollo

El proyecto utiliza HTML, CSS y JavaScript sin proceso de compilación, más un lanzador local basado en la biblioteca estándar de Python. La interfaz se comparte entre GitHub Pages y la ejecución local.

## Licencia

El repositorio aún no tiene una licencia. Que sea público no concede automáticamente permiso para reutilizar, modificar o redistribuir el código.
