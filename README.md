# Eagle para JinSB

[Fuente de JinSB](https://leonardob8777-bit.github.io/eagle-island-jinsb/repo.json) · [Simular el Dock](https://leonardob8777-bit.github.io/eagle-island-jinsb/dock/) · [Simular la isla](https://leonardob8777-bit.github.io/eagle-island-jinsb/)

## Eagle Dock 0.1.0 · Experimental

Cristal ahumado y un reflejo diagonal que cruza la base por detrás de los iconos. El acabado se superpone al material del Dock del iPhone. Los iconos y el fondo original conservan su orden y sus controles.

1. En **Sources**, actualiza la fuente que aparece como **Eagle Island**. Si aún no la tienes, añade el enlace de arriba.
2. Instala **Eagle Dock 0.1.0** y actívalo en **Tweaks → Eagle Dock**. Eagle Island es independiente y puede quedarse como está.
3. Elige **Ónix** para combinar el grafito con luz blanca, **Glaciar** para usar azul hielo o **Aurora** para violeta e índigo.

Por defecto el reflejo recorre el Dock una vez en dos segundos al activar el tema o al volver a montarse el Dock. Volver al inicio puede reutilizar el mismo Dock sin repetir el reflejo. El modo **Continuo** repite el recorrido y **Fijo** mantiene la luz sin movimiento. También puedes ajustar la intensidad, la duración y el borde. Para volver al aspecto de iOS, desactiva Eagle Dock.

Esta primera versión está pensada para el Dock estándar del iPhone. Si no se reconocen el fondo, sus dimensiones o la lista de iconos, el tema se omite. Los ensayos con vistas simuladas no acreditan el resultado físico. El Dock flotante de iPad y iPhone Duo queda fuera del alcance de esta versión.

---

# Eagle Island para JinSB · 0.2.5 experimental

En el estilo **Eagle**, el fondo, el degradado y la luz comparten el recorte de la cápsula. Al abrir o cerrar una actividad, el tema usa los tiempos de la animación de tamaño y de las esquinas que ofrece iOS. Así puede acompañar la isla entre las actualizaciones de JinSB.

## Instalación y actualización

1. Desactiva **Eagle Island** en **Tweaks** y cierra JinSB por completo para descargar la versión anterior de la memoria.
2. Abre JinSB y actualiza la fuente en **Sources** antes de iniciar la sesión habitual. Instala **Eagle Island 0.2.5**.
3. En **Tweaks → Eagle Island → Efecto**, elige **Eagle** para usar el degradado blanco y negro. Comprueba que **Activar diseño 0.2.5** está encendido. Una instalación nueva empieza con el diseño apagado y Aura seleccionado. Las actualizaciones conservan los ajustes guardados.

Para probarlo, abre el reproductor desde la isla compacta, ciérralo y cambia de sentido a mitad del movimiento. En la simulación web también puedes tocar la isla. Si la interfaz del iPhone se cierra, desactiva Eagle Island y evita repetir la prueba. Mantén la 0.2.0 desactivada por los cierres de SpringBoard registrados con esa versión.

## Acabados

- **Eagle** combina diez tonos de blanco a negro con un reflejo difuso. La sombra bajo el contador aumenta gradualmente con la altura de la isla. La onda de audio queda sobre negro. La portada, los textos, los gestos y los controles siguen siendo los de iOS.
- **Aura** y **Órbita** conservan los colores y ajustes de opacidad. Con **Color completo** y **Color interior en actividades**, la decoración se ajusta a la cápsula o a la burbuja durante el movimiento y recupera el margen exterior al volver al reposo.
- **Reducir movimiento** desactiva las animaciones decorativas y mantiene el ajuste al tamaño de la isla.

## Alcance

Esta versión es experimental. Las pruebas se hicieron en un simulador con vistas propias. Falta verificar los tiempos y la forma de la isla real con JinSB en el iPhone.

Eagle usa el tiempo de inicio de las animaciones compatibles de tamaño y radio. Si inviertes el gesto, puede combinar hasta cuatro cambios de tamaño simultáneos de UIKit. Si el sistema cambia el origen de la isla, la combinación es incompatible o faltan los tiempos, Eagle sigue las dimensiones visibles. Puede apreciarse un desfase breve al inicio o al invertir el gesto. En las actividades el efecto se recorta dentro de la forma calculada. En reposo conserva el margen exterior configurado.

El efecto solo añade capas decorativas y excluye el contenedor de contenido que provocaba conflictos en 0.2.0. Si iOS retira u oculta la superficie, la decoración depende de que vuelva a ofrecer una compatible. El contorno de iOS y los recortes físicos pueden seguir visibles. Si no se puede preparar el degradado, Eagle usa un fondo negro con luz difusa.

## Código y licencia

En el repositorio público, `src/EagleDock/` contiene el código de Eagle Dock y `src/` conserva el de Eagle Island en su ubicación original. El manifiesto `repo.json` indica la ruta y la suma SHA-256 de cada paquete.

Licencia MIT. Inspiración visual de Eagle. [API y formato de fuentes de JinSB](https://github.com/34306/jinsb/tree/412cb4508ddd82abb99db8c778d252a7b5ac9e65/source_template).
