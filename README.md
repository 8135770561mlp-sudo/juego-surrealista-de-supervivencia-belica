# La guerra del insomnio

Juego 3D surrealista de supervivencia por oleadas para la web y el celular. Una persona contra el ejército del insomnio, con animales que se pueden montar, volar, agarrar y lanzar.

**Jugar:** https://8135770561mlp-sudo.github.io/juego-surrealista-de-supervivencia-belica/ (requiere GitHub Pages activo: Settings → Pages → Deploy from a branch → `main` / root).

## Controles

| Acción | Celular | Computadora |
|---|---|---|
| Moverse | Cruceta | WASD o flechas |
| Girar 360° | Arrastrar o botones de giro | Arrastrar con el ratón, Q y E |
| Zoom | Pellizcar o lupas | Rueda, + y − |
| Disparar | Botón del ojo | Clic o F |
| Saltar / subir volando | Flechas dobles | Espacio |
| Llamar, montar, agarrar animales | Botón verde | R |
| Poderes | Botones de colores | 1 a 4 |

## Archivos

- `index.html`: página y estilos
- `juego.js`: mundo, combate, controles y manejo de animales
- `animales.js`: especies, carga y animación
- `materiales.js`: texturas realistas (pelo, plumas, piel, mármol, arena…)

Para probarlo en tu computadora hace falta un servidor local, por ejemplo `python3 -m http.server`.

## Créditos

- [three.js](https://threejs.org) (MIT).
- Tiburón, peces de arrecife y texturas de arena, roca y corteza: [Babylon.js Assets](https://github.com/BabylonJS/Assets), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modificados: menos caras, texturas reducidas y peces separados del cardumen.
- Barramundi: Microsoft, [glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets), CC0. Texturas reducidas.
- Zorro: [glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox), modelo de PixelMannen (CC0), esqueleto y animación de tomkranis (CC BY 4.0), conversión de `@AsoboStudio` y `@scurest` (CC BY 4.0). Se suaviza la malla al cargar.
- Caballo, guacamaya, cigüeña y flamenco: [mirada](https://mirada.com), de [ro.me](https://rome.mrdoob.com), tomados de los ejemplos de three.js, igual que la textura del agua. Se suaviza la malla al cargar.
