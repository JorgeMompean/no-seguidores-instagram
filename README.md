# IG Unfollow Tracker

Herramienta web que analiza tu exportación de Instagram y te muestra qué cuentas sigues pero **no te siguen de vuelta**. Todo ocurre en tu navegador — ningún dato sale de tu dispositivo.

> **Demo:** [jorgemompean.github.io/no-seguidores-instagram](https://jorgemompean.github.io/no-seguidores-instagram)

---

## ✨ Características

- **Dos modos de importación** — sube directamente el `.zip` de Instagram, o los archivos HTML sueltos
- **Favoritos persistentes** — exporta e importa tu lista de favoritos como JSON para conservarlos entre sesiones
- **Sin servidores ni registro** — 100% client-side, tus datos no van a ningún sitio
- **Modo oscuro / claro** — oscuro por defecto, con persistencia en `localStorage`
- **100% responsive** — funciona en móvil, tablet y escritorio
- **Sesión guardada** — al reabrir la página no hay que volver a subir los archivos

---

## 📂 Estructura del proyecto

```
no-seguidores-instagram/
├── src/
│   ├── css/
│   │   └── main.css          # Todos los estilos (tokens, componentes, responsive)
│   ├── js/
│   │   └── app.js            # Toda la lógica (parse, localStorage, export/import favs)
│   └── images/
│       └── favicon.svg       # Favicon SVG bicolor
├── images/
│   ├── tutorial-desktop/     # Capturas para el README (escritorio)
│   └── tutorial-android/     # Capturas para el README (móvil)
├── assets-example/
│   └── *.zip                 # ZIP de ejemplo con estructura real de Instagram
├── old/                      # Versión anterior (referencia)
├── index.html                # Solo HTML + dependencias
├── .gitignore
└── README.md
```

---

## 🚀 Cómo usar

### 1. Exporta tus datos de Instagram

1. Abre Instagram → **Configuración** → **Tu actividad** → **Descargar tu información**
2. Selecciona **"Formato JSON"** *(o HTML, ambos funcionan)*
3. En **Rango de fechas** deja "Todo el tiempo"
4. Haz clic en **"Solicitar descarga"** e introduce tu contraseña
5. Recibirás un email de Instagram con el enlace de descarga (puede tardar minutos u horas)
6. Descarga el `.zip` — ese es el archivo que vas a subir

### 2. Importa en la herramienta

Tienes dos opciones en la pantalla de inicio:

| Opción | Cuándo usarla |
|--------|---------------|
| **Archivo `.zip`** | Sube directamente el ZIP descargado de Instagram. La herramienta extrae `following.html` y todos los archivos `followers_N.html` automáticamente, sumando sus seguidores sin duplicados. |
| **Archivos HTML** | Si ya descomprimiste el ZIP, ve a `connections/followers_and_following/` y sube los dos archivos por separado. |

### 3. Gestiona los resultados

- **Abrir perfil** → abre el perfil en Instagram para hacer unfollow manualmente (se marca como ✓ Hecho)
- **Estrella ★** → marca como favorito a quien quieras conservar (no aparecerá en la lista principal)
- **✕** → desmarca un perfil como "visitado" si quieres revisarlo de nuevo

---

## 💾 Persistencia de favoritos en el navegador

Los favoritos que marcas con la estrella ⭐ se guardan **automáticamente en tu `localStorage`** (`ig_favs`) de manera persistente e independiente del archivo analizado:

- **Al subir un nuevo `.zip` o nuevos HTMLs:** Tus favoritos **se conservan intactos** y se excluyen de la lista de pendientes de forma automática.
- **Sin pasos extra:** No tienes que exportar ni importar archivos para conservar tus listas.
- **Protección de almacenamiento:** La aplicación solicita automáticamente `navigator.storage.persist()` al navegador para prevenir que el sistema operativo o el navegador borren los datos en limpiezas de caché automáticas.
- **Gestión:** Puedes consultar tus favoritos en la pestaña **Favoritos**, buscarlos o vaciarlos con el botón de papelera cuando desees.

---

## 🌐 Despliegue en GitHub Pages

No hay pasos de build. Solo:

1. Haz push de todos los archivos a la rama `main`
2. Ve a **Settings → Pages → Source: `main` / `/ (root)`**
3. GitHub Pages sirve el `index.html` directamente

La única dependencia externa es [JSZip](https://stuk.github.io/jszip/) (cargada desde jsDelivr CDN), que se usa para leer el `.zip` en el navegador. Las fuentes de Google Fonts también requieren conexión a internet.

---

## 🔧 Desarrollo local

No se necesita ningún servidor ni bundler. Abre el `index.html` directamente en el navegador, o usa cualquier servidor estático:

```bash
# Python 3
python3 -m http.server 8080

# Node.js (npx)
npx serve .
```

---

## 🛠️ Tecnologías

| Tecnología | Uso |
|------------|-----|
| HTML5 / CSS3 | Estructura y estilos |
| JavaScript ES2021 | Lógica de la aplicación |
| [JSZip](https://stuk.github.io/jszip/) v3 | Lectura del ZIP en el navegador |
| [Inter](https://fonts.google.com/specimen/Inter) | Tipografía |
| `localStorage` | Persistencia de sesión, favoritos y tema |

---

## 📄 Licencia

MIT — úsalo, modifícalo y compártelo libremente.

