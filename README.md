# Eagle Island para JinSB · 0.2.0 experimental

Tema de color completo inspirado en Eagle, con estilos Aura y Órbita. Añade relleno bajo el contenido nativo, borde grueso permanente y seguimiento directo de superficies individuales, incluida la burbuja de grabación.

## Añadir la fuente

En **Sources** de JinSB, añade esta dirección:

https://leonardob8777-bit.github.io/eagle-island-jinsb/repo.json

Instala **Eagle Island** y actívalo desde **Tweaks** con la sesión habitual de JinSB funcionando. Activa **Color completo**. Los ajustes nuevos empiezan con fondo al 100%, grosor8 pt y presencia en reposo 6 pt. **Animación continua** mantiene brillo y órbita; el seguimiento geométrico no usa ese ciclo.

[Vista previa interactiva](https://leonardob8777-bit.github.io/eagle-island-jinsb/) · La vista previa es una simulación sin conexión al teléfono.

## Estado

**Experimental: 0.2 pendiente de validación física en iPhone.** Corrige el satélite excluido, grosor reducido y retraso adicional observados en 0.1. Pasan 23 pruebas del script con bridge simulado y 23 contratos UIKit/Core Animation en simulador iOS 26.5. Esto no acredita el bridge remoto ni la isla en iOS 27. Los recortes físicos de cámara y sensores permanecen negros; los fondos/gain-maps y el clipping nativos pueden limitar el color completo o el margen en un dispositivo concreto.

La reacción se basa en cambios de geometría. No clasifica aplicaciones ni analiza audio. Requiere una versión funcional de JinSB con Sources y Tweaks y una superficie compatible de Isla Dinámica; no habilita una isla en dispositivos que carecen de ella.

**Tras actualizar desde 0.1.0, cierra JinSB por completo, vuelve a abrirlo y restablece su sesión** para cargar el código nuevo; apagar y encender el paquete no recarga el script. Para retirarlo, apaga el tweak.

## Código y licencia

`src/tweak.js` y `src/package.json` contienen el código y los ajustes. `packages/` contiene el paquete instalable que declara `repo.json`, con su SHA-256.

Código nuevo bajo licencia MIT. Inspiración visual: Eagle. API y formato de fuentes: [JinSB](https://github.com/34306/jinsb/tree/412cb4508ddd82abb99db8c778d252a7b5ac9e65/source_template).
