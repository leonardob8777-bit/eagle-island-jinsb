# Eagle Island para JinSB · 0.1.0 experimental

Halo neón inspirado en Eagle, con estilos Aura y Órbita. El contorno está diseñado para acompañar los cambios de tamaño de la Isla Dinámica.

## Añadir la fuente

En **Sources** de JinSB, añade esta dirección:

https://leonardob8777-bit.github.io/eagle-island-jinsb/repo.json

Instala **Eagle Island** y actívalo desde **Tweaks** con la sesión habitual de JinSB funcionando. Elige estilo, color, intensidad, grosor y duración. Por defecto el movimiento reacciona a los cambios de tamaño; **Animación continua** lo mantiene entre cambios.

[Vista previa interactiva](https://leonardob8777-bit.github.io/eagle-island-jinsb/) · La vista previa es una simulación sin conexión al teléfono.

## Estado

**Experimental: todavía sin validación física en iPhone.** Pasan 17 pruebas del script con bridge simulado y 15 comprobaciones de contratos UIKit/Core Animation en simulador iOS 26.5. Esto no acredita el funcionamiento del bridge remoto ni de la isla en iOS 27.

La reacción se basa en cambios de geometría. No clasifica aplicaciones ni analiza audio. Requiere una versión funcional de JinSB con Sources y Tweaks y una superficie compatible de Isla Dinámica; no habilita una isla en dispositivos que carecen de ella.

Para retirarlo, apaga el tweak. Para cargar una actualización de código, cierra y vuelve a abrir JinSB y restablece su sesión; apagar y encender el paquete no recarga el script.

## Código y licencia

`src/tweak.js` y `src/package.json` contienen el código y los ajustes. `packages/` contiene el paquete instalable que declara `repo.json`, con su SHA-256.

Código nuevo bajo licencia MIT. Inspiración visual: Eagle. API y formato de fuentes: [JinSB](https://github.com/34306/jinsb/tree/412cb4508ddd82abb99db8c778d252a7b5ac9e65/source_template).
