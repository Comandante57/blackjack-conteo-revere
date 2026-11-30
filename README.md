# Blackjack · Conteo Revere

App de escritorio (HTML + CSS + JavaScript, sin instalaciones) con estética minimalista oscura:
cartas blancas grandes, fichas de colores en carrusel y botones circulares.

**Abrir:** doble clic en `Iniciar Blackjack.bat` (abre una ventana propia de Edge) o abre `index.html` en cualquier navegador.

## Modos

| Modo | Para qué sirve |
|------|----------------|
| **Juego** | Simulador de entrenamiento con sabot real (1–8 mazos, carta de corte). Apuestas con fichas, seguro, doblar, separar (hasta 4 manos), rendición. Te avisa cuando te equivocas y mide tu precisión. |
| **Calculadora** | Para una mesa real/online: introduces las cartas que ves (tu mano, **las del crupier** y las de otros jugadores) y te dice la jugada óptima con desviaciones según la cuenta. El conteo se guarda aunque cierres la ventana. |

Cambia de modo con las pestañas de arriba o con **F2**.

## Conteo

- Sistemas: **Revere Avanzado (RAPC, por defecto)**, Revere Point Count, Revere 14, Hi-Lo y Zen.
- Se cuentan todas las cartas visibles, incluida la carta oculta del crupier cuando se descubre.
- Cuenta corriente, cuenta real (por mazos restantes), equivalente Hi-Lo, penetración, ventaja estimada,
  apuesta sugerida (rango configurable) y apuesta Kelly.
- Composición restante por valor (qué cartas sobran/faltan) y densidad exacta de dieces para el seguro.

## Estrategia

- Estrategia básica multi-mazo con reglas configurables (S17/H17, DAS, rendición, 3:2 o 6:5).
- Desviaciones **Illustrious 18 + Fab 4**: los índices (definidos en Hi-Lo) se traducen a la escala del
  sistema elegido mediante su factor de varianza (RAPC ≈ ×3,22).
- **EV de cada acción** calculado con la composición restante real del sabot, y distribución de cómo
  terminará el crupier.

## Atajos

- Juego: `H` pedir · `S` plantarse · `D` doblar · `P` separar · `R` rendirse · `Espacio` repartir · `←/→` ficha · `Y/N` seguro
- Calculadora: `2`–`9`, `0/J/Q/K` = 10, `A` = As · `I` seguro (cuando el crupier muestra As) · `Tab` cambia destino · `C` crupier · `M` mesa · `Espacio` mi mano · `Retroceso` deshacer · `Enter` nueva ronda

## Estructura

```
index.html            Página principal
css/styles.css        Estilos
js/config.js          Sistemas de conteo, fichas y valores por defecto
js/core.js            Utilidades, sabot y contador
js/strategy.js        Estrategia básica, desviaciones y motor de EV
js/game.js            Modo Juego
js/calc.js            Modo Calculadora
js/ui.js              Interfaz
js/main.js            Arranque, sonido y teclado
Iniciar Blackjack.bat Lanzador en ventana propia
```

El archivo original `calculadora blackjack.html` se conserva sin cambios.

> Es una herramienta de práctica con fichas ficticias. Los casinos pueden prohibir el uso de dispositivos durante el juego.
