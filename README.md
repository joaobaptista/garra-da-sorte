# Garra da Sorte

Máquina de pegar pelúcias em 3D, no navegador, com física inspirada na máquina real.

**Jogar:** https://joaobaptista.github.io/garra-da-sorte/

## Controles

| Ação | Celular | Teclado |
| --- | --- | --- |
| Inserir ficha | Botão amarelo | Espaço |
| Mover a garra | Joystick | Setas ou WASD |
| Descer | Botão roxo | Espaço |
| Olhar em volta | Arrastar o vidro ou "De lado" | Arrastar com o mouse |

## Níveis

| Nível | Garra | Tempo |
| --- | --- | --- |
| Fácil | Aperto firme, quase sem balanço | 40 s |
| Normal | Aperto médio | 20 s |
| Difícil | Aperto fraco, afrouxa na subida | 15 s |
| Mestre | Escorregadia, rápida, balança muito | 10 s |

Os valores ficam em `NIVEIS`, em `jogo.js`.

## Arquivos

- `index.html`: página, painel e janelas
- `fisica.js`: pelúcias, garra, cabo e ciclo da jogada
- `bichos.js`: desenho e formato de colisão de cada pelúcia
- `jogo.js`: cena 3D, controles, som e placar

Não há etapa de build. O Three.js 0.160.0 vem do jsDelivr e as fontes, do Google Fonts.

## Rodar no computador

```sh
python3 -m http.server 8000
```

Depois abra http://localhost:8000.

Fichas, prêmios e ajustes ficam guardados apenas no navegador de quem joga.
