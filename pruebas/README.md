# Pruebas automáticas

Corren la app en **modo local** (servidor simulado con las mismas reglas que Firebase) con varias personas a la vez (`?who=nombre` = un celular distinto). Cada prueba levanta su propio servidor local.

Necesitan Node 18+, Python 3 y Playwright con Chrome (`npm i playwright`; si Chrome no está en `/usr/bin/google-chrome`, indicar la ruta con `CHROME=/ruta/al/chrome`).

| Prueba | Qué comprueba |
|---|---|
| `node pruebas/flow.mjs` | Registro (nombre real, foto), código de anfitrión y límite de intentos, categorías, alineación, partidos, entrenos con fotos, aprobar jugadores, pagos, asistencia, permisos (un jugador no puede escribir ni ver pagos ajenos), sesión guardada, quitar anfitrión en vivo. |
| `node pruebas/extra.mjs` | Editar partido/entreno, cambio de formación, borrar categoría en cascada, código antes del registro, persona borrada vuelve al registro. |
| `node pruebas/update.mjs` | Publicar versiones nuevas con la app abierta: no recarga si alguien escribe, se actualiza sola después, conserva sesión, rol y datos, se repara si otra app borra copias, sin bucles. |
| `node pruebas/borrar.mjs` | Un anfitrión se borra a sí mismo y borra a otra persona: no queda su nombre en Personas, plantel, alineación, pagos, registro ni anfitriones; lo que creó para el club se conserva. |
| `node pruebas/pagos.mjs` | Recordatorios de pago (simula el día 2 y el día 9 del mes): franja y aviso para quien debe, tarjeta del anfitrión, WhatsApp a cada acudiente y al grupo, número inválido, mensaje propio, desaparece al pagar, plazo y mes sin cobro. |
| `node pruebas/uniformes.mjs` | El anfitrión elige el uniforme de cada entreno y partido (simula lunes 7 dic: martes negro, miércoles rojo, sábado negro); el jugador lo ve en las tarjetas, en Inicio y en «¿Qué uniforme toca?», y los cambios le llegan en vivo. |
| `node pruebas/formadores.mjs` | Registro como formador, el anfitrión lo nombra con categorías (desde Personas y desde la categoría); todos ven quién es el formador de cada categoría y el jugador ve «Tu formador»; el formador solo ve sus categorías en Lista y al programar, no ve Pagos ni Personas, el servidor le rechaza otras categorías, pagos, celulares y sacar jugadores; no paga cuota ni recibe recordatorios aunque esté en el plantel; el anfitrión llama a lista a los formadores, cambia sus categorías y le quita el rol en vivo. |
| `node pruebas/install.mjs` | Que Chrome la considere instalable y que abra sin internet. |

Las capturas quedan en `/tmp/elite-capturas-*.png`.
