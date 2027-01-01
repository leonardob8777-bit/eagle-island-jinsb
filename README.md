# Eagle Island para JinSB · 0.2.4 experimental

La versión 0.2.3 apagaba el tema durante la expansión y lo volvía a encender al final. La 0.2.4 conserva el fondo y el degradado al tocar la isla. La luz y la sombra se ajustan al tamaño visible mientras el reproductor se abre o se cierra.

[Probar la simulación interactiva](https://leonardob8777-bit.github.io/eagle-island-jinsb/) · [Fuente de JinSB](https://leonardob8777-bit.github.io/eagle-island-jinsb/repo.json)

## Instalación y actualización

1. Desactiva **Eagle Island** en **Tweaks** y cierra JinSB por completo para descargar la versión anterior de la memoria.
2. Abre JinSB y actualiza la fuente en **Sources** antes de iniciar la sesión habitual. Instala **Eagle Island 0.2.4**.
3. En **Tweaks → Eagle Island → Efecto**, elige **Eagle** para usar el degradado blanco y negro. Comprueba que **Activar diseño 0.2.4** está encendido. Una instalación nueva empieza con el diseño apagado y Aura seleccionado. Las actualizaciones conservan los ajustes guardados.

Para probar la corrección, abre el reproductor desde la isla compacta y vuelve a cerrarlo. El degradado debe seguir visible al cambiar de tamaño. Si la interfaz del iPhone se cierra, desactiva Eagle Island y evita repetir la prueba. Mantén la 0.2.0 desactivada por los cierres de SpringBoard registrados con esa versión.

## Acabados

- **Eagle** combina diez tonos de blanco a negro con un reflejo difuso. La sombra bajo el contador aumenta gradualmente con la altura de la isla. La onda de audio queda sobre negro. La portada, los textos, los gestos y los controles siguen siendo los de iOS.
- **Aura** y **Órbita** conservan los colores y ajustes de opacidad. Con **Color completo** y **Color interior en actividades**, la decoración se ajusta a la cápsula o a la burbuja durante el movimiento y recupera el margen exterior al volver al reposo.
- **Reducir movimiento** desactiva las animaciones decorativas y mantiene el ajuste al tamaño de la isla.

## Alcance

La 0.2.4 se ha probado con simulaciones. Falta confirmar el comportamiento en JinSB en un iPhone. La decoración usa las dimensiones visibles que entrega iOS. Si faltan, conserva brevemente un tamaño que cabe dentro de la isla y después usa las dimensiones de destino. El seguimiento está limitado a una serie corta de comprobaciones por transición. Una animación larga o una actualización tardía pueden producir un desfase hasta el siguiente cambio de la isla.

El efecto solo añade capas decorativas y excluye el contenedor de contenido que provocaba conflictos en 0.2.0. Si iOS retira u oculta la superficie, la decoración depende de que vuelva a ofrecer una compatible. El contorno de iOS y los recortes físicos pueden seguir visibles. Si no se puede preparar el degradado, Eagle usa un fondo negro con luz difusa.

## Código y licencia

En la fuente pública, `src/tweak.js` y `src/package.json` contienen el script y los ajustes. El manifiesto `repo.json` publica la ruta y la suma SHA-256 del paquete instalable.

Licencia MIT. Inspiración visual de Eagle. [API y formato de fuentes de JinSB](https://github.com/34306/jinsb/tree/412cb4508ddd82abb99db8c778d252a7b5ac9e65/source_template).
