# Massuco Inmobiliaria — sitio web

Sitio estático en HTML + CSS + JS puros (sin instalación ni build).

## Cómo verlo

- **Más simple:** hacer doble clic en `index.html` (se abre en el navegador).
- **Con servidor local** (recomendado para probar como si estuviera online):

  ```bash
  cd Massuco-web-
  python3 -m http.server 8765
  ```

  y abrir <http://localhost:8765>.

Cada sección tiene su propia dirección: `index.html#propiedades`, `#servicios`, `#nosotros`, `#contacto`.

## Estructura

```
index.html          Textos de cada sección + las fichas de propiedades (#cardPool)
css/styles.css      Todos los estilos (colores en :root, al principio del archivo)
js/app.js           Navegación, filtros, ficha (modal), galería, formularios
assets/             Logo, favicon y fotos (una carpeta por propiedad; assets/propiedades/<calle-altura>/)
_originales/        Fotos originales en PNG sin optimizar (no se usan en la web)
_backup-original/   index.html tal como estaba antes de esta etapa de trabajo
```

## Tareas habituales

**Agregar una propiedad:** en `index.html`, dentro de `#cardPool`, copiar una ficha
`<article class="card">` completa y cambiar los datos. Las instrucciones están en el
comentario que abre `#cardPool`. El listado, los filtros (zonas/tipos) y el contador se
actualizan solos.

**Marcarla como vendida / alquilada:** agregar `data-status="vendida"` (o `"alquilada"`) al `<article>`,
igual que las que ya están así.

**Destacarla en el Inicio:** agregar `data-featured="true"` al `<article>`.

**Fotos:** guardarlas en `assets/propiedades/<calle-altura>/` como JPG de ~1100 px de largo
(así pesan ~150 KB en vez de ~2 MB). Para la foto de portada de la tarjeta conviene una versión chica (`card.jpg`, ~720 px).

**Casa en Terravista:** las 25 fotos ya están optimizadas en `assets/casa-terravista/` y hay una ficha
lista, comentada, al final de `#cardPool`. Falta completar los datos (`[COMPLETAR]`) y sacar el comentario.

**Cambiar colores:** variables al comienzo de `css/styles.css` (`--blue`, `--red`, `--honey`, `--cream`…).

**Teléfono / WhatsApp:** el número está en `js/app.js` (`WA_NUMBER`) y en los links `wa.me/…` de `index.html`.

## Pendientes que dependen de vos

- Datos de la casa de Terravista (título, zona, dirección, precio, ambientes, descripción).
- Cuando tengas dominio: agregar `og:url` y `og:image` (URL completa) en el `<head>` de `index.html`.
