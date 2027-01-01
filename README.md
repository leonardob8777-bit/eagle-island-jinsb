# Eagle Island para JinSB · 0.2.3 experimental

El nuevo estilo **Eagle** combina un degradado de blanco a negro con luz difusa. Deja oscuro el fondo bajo la onda de audio y los controles de música. Durante un cambio de tamaño, la decoración se oculta para que iOS anime la isla. Cuando se estabiliza, la luz vuelve en 0,32 segundos.

[Probar la simulación interactiva](https://leonardob8777-bit.github.io/eagle-island-jinsb/) · [Fuente de JinSB](https://leonardob8777-bit.github.io/eagle-island-jinsb/repo.json)

## Instalación y actualización

1. Si ya usas Eagle Island, desactiva el paquete en **Tweaks** y cierra JinSB por completo para descargar la versión anterior de la memoria. Mantén la 0.2.0 desactivada por los cierres de SpringBoard registrados con esa versión.
2. Abre JinSB y actualiza la fuente en **Sources** antes de iniciar la sesión habitual. Instala **Eagle Island 0.2.3**.
3. En **Tweaks → Eagle Island → Efecto**, selecciona **Eagle** y enciende **Activar diseño 0.2.3**. El interruptor conserva tu elección si vienes de la 0.2.1 o la 0.2.2. En instalaciones nuevas empieza apagado.

Si la interfaz del iPhone vuelve a cerrarse, desactiva Eagle Island y evita repetir la prueba.

## Acabados

- **Eagle** usa una paleta propia con diez tonos, un sombreado vertical para el reproductor expandido y un reflejo difuso dentro del fondo. El efecto conserva la portada, la tipografía, la onda, los gestos y los controles originales de iOS.
- **Aura** y **Órbita** conservan la paleta de colores y los ajustes de opacidad. Con **Color completo** y **Color interior en actividades**, el tema se queda dentro de la cápsula o la burbuja. El margen y el brillo exteriores se reservan para el reposo. Desactivar el acabado interior permite recuperar el borde exterior anterior.
- **Reducir movimiento** conserva el acabado estático sin el fundido ni las animaciones decorativas.

## Límites

La versión 0.2.3 está pendiente de prueba con JinSB en el iPhone. Se distingue entre reposo y actividad por las dimensiones de la superficie. El contorno que dibuja iOS y los recortes físicos pueden seguir visibles. Si el sistema no permite preparar el degradado, Eagle usa un fondo negro con luz difusa. Si la geometría no se estabiliza, el efecto permanece oculto hasta una nueva actualización de la isla.

La vista previa usa un reproductor de ejemplo. El script solo añade capas decorativas y excluye el contenedor de contenido que provocaba conflictos en 0.2.0. No analiza música ni sustituye las vistas nativas.

## Código y licencia

En la fuente pública, `src/tweak.js` y `src/package.json` contienen el script y los ajustes. El manifiesto `repo.json` publica la ruta y la suma SHA-256 del paquete instalable.

Licencia MIT. Inspiración visual de Eagle. [API y formato de fuentes de JinSB](https://github.com/34306/jinsb/tree/412cb4508ddd82abb99db8c778d252a7b5ac9e65/source_template).
