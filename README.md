# Eagle Island para JinSB · 0.2.2 experimental

**Desactiva la 0.2.0.** Se han registrado cierres de SpringBoard durante el cambio de tamaño de la isla. La 0.2.2 conserva la corrección de estabilidad introducida en 0.2.1 y unifica la forma del relleno y el borde. La corrección visual aún debe comprobarse en un iPhone físico.

## Actualizar

1. Desactiva **Eagle Island** en **Tweaks** y cierra JinSB por completo. Cambiar el interruptor no descarga el script anterior de la memoria.
2. Vuelve a abrir JinSB. Antes de iniciar la sesión habitual, actualiza [la fuente en Sources](https://leonardob8777-bit.github.io/eagle-island-jinsb/repo.json) e instala **0.2.2**. Si todavía aparece 0.2.0, déjala desactivada.
3. En **Tweaks → Eagle Island**, revisa **Activar diseño 0.2.2**. El ajuste se conserva al actualizar desde la 0.2.1. En instalaciones nuevas empieza apagado.
4. Activa **Color completo** y deja **Opacidad del fondo** al **100 %** para un color uniforme. **Cubrir línea oscura** añade por defecto 1 punto de color hacia dentro y otro hacia fuera. Puedes cambiarlo entre 0 y 2 puntos en pasos de 0,5. El control de brillo regula la luz exterior. Si desactivas el fondo, ajusta también la intensidad del borde.

Si vuelve a cerrarse la interfaz del iPhone, desactiva el paquete y evita repetir la prueba. El diseño se puede retirar apagando el interruptor. La sesión anterior debe estar cerrada para que el código actualizado entre en uso.

## Funcionamiento

- El relleno llega hasta el límite exterior del borde. Las dos capas comparten tamaño, radio, curva y escala de pantalla. Con el fondo activo, el borde permanece opaco aunque se baje el brillo.
- Conserva los estilos Aura y Órbita, el color de fondo, el grosor base de 8 puntos y el margen base de 6 puntos. La cobertura adicional respeta el máximo de 14 puntos de grosor y 12 de margen. El efecto decorativo responde a cambios de tamaño. No analiza audio.
- Dibuja con capas de Core Animation. Mantiene intactas las subvistas nativas y excluye el contenedor interno de contenido. Cuando no hay una superficie compatible, deja la isla sin decorar.
- Agrupa los cambios de tamaño durante 20 ms y los procesa después de que iOS haya ejecutado su método de diseño. Descarta el trabajo pendiente al desactivar el tema.
- Mantiene por separado las superficies compatibles de la cápsula principal y la burbuja de grabación. Los sensores físicos, las capas opacas y el recorte de iOS pueden limitar el relleno o el borde.

[Vista previa interactiva](https://leonardob8777-bit.github.io/eagle-island-jinsb/) · Simulación visual independiente del teléfono.

## Código y licencia

En la fuente pública, `src/tweak.js` y `src/package.json` contienen el script y los ajustes. El manifiesto `repo.json` publica la ruta y la suma SHA-256 del paquete instalable.

Código bajo licencia MIT. Inspiración visual de Eagle. [API y formato de fuentes de JinSB](https://github.com/34306/jinsb/tree/412cb4508ddd82abb99db8c778d252a7b5ac9e65/source_template).
