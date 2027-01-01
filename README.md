# Eagle Island para JinSB · 0.2.1 experimental

**Desactiva la 0.2.0.** Se han registrado cierres de SpringBoard durante el cambio de tamaño de la isla. La versión 0.2.1 elimina la inserción de vistas que podía interferir con el contenido de iOS. Está pendiente de validación en un iPhone físico.

## Actualizar

1. Desactiva **Eagle Island** en **Tweaks** y cierra JinSB por completo. Cambiar el interruptor no descarga el script anterior de la memoria.
2. Vuelve a abrir JinSB. Antes de iniciar la sesión habitual, actualiza [la fuente en Sources](https://leonardob8777-bit.github.io/eagle-island-jinsb/repo.json) e instala **0.2.1**. Si todavía aparece 0.2.0, déjala desactivada.
3. El nuevo interruptor **Activar diseño 0.2.1** empieza apagado incluso si JinSB enciende el paquete durante la instalación. Se encuentra en **Tweaks → Eagle Island**. Con el diseño apagado, la primera carga del script no registra observadores ni crea capas.

Si vuelve a cerrarse la interfaz del iPhone, desactiva el paquete y evita repetir la prueba. El diseño se puede retirar apagando el interruptor. La sesión anterior debe estar cerrada para que el código actualizado entre en uso.

## Funcionamiento

- Conserva los estilos Aura y Órbita, el color de fondo, el borde inicial de 8 puntos y el margen exterior de 6 puntos. El efecto decorativo responde a cambios de tamaño. No analiza audio.
- Dibuja con capas de Core Animation. Mantiene intactas las subvistas nativas y excluye el contenedor interno de contenido. Cuando no hay una superficie compatible, deja la isla sin decorar.
- Agrupa los cambios de tamaño durante 20 ms y los procesa después de que iOS haya ejecutado su método de diseño. Descarta el trabajo pendiente al desactivar el tema.
- Mantiene por separado las superficies compatibles de la cápsula principal y la burbuja de grabación. Los sensores físicos, las capas opacas y el recorte de iOS pueden limitar el relleno o el borde.

[Vista previa interactiva](https://leonardob8777-bit.github.io/eagle-island-jinsb/) · Simulación visual independiente del teléfono.

## Código y licencia

En la fuente pública, `src/tweak.js` y `src/package.json` contienen el script y los ajustes. El manifiesto `repo.json` publica la ruta y la suma SHA-256 del paquete instalable.

Código bajo licencia MIT. Inspiración visual de Eagle. [API y formato de fuentes de JinSB](https://github.com/34306/jinsb/tree/412cb4508ddd82abb99db8c778d252a7b5ac9e65/source_template).
