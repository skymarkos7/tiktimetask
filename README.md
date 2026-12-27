# TikTimeTask

Um gestor de tarefas que marca o tempo. Cada tarefa é uma cor de areia: enquanto você trabalha, ela cai na garrafa, e no fim do dia dá para ver para onde foram as horas. O tempo já sai convertido para o SGP.

![A tela do TikTimeTask: a garrafa com as camadas de areia do dia, o histórico ligado a cada camada, a tarefa de agora com o relógio e a lista com tempo e SGP](docs/tela.webp)

## O que dá para fazer

- **Marcar o tempo** com um toque. Começar uma tarefa para a outra, então nenhuma hora conta em dobro.
- **Corrigir o dia** depois: mudar um horário, trocar a tarefa, acrescentar um período esquecido. Se ele entra no meio de outro, o outro se ajusta.
- **Lançar no SGP.** Cada tarefa mostra o valor pela tabela, e você marca o que já lançou. Se trabalhar mais nela depois, ele mostra só o que falta. "Copiar o dia" leva tarefa, tempo e SGP prontos para colar.
- **Ver a semana** em sete garrafinhas e abrir qualquer dia.
- **Fechar a página sem perder nada.** A tarefa continua contando. Se o computador dormiu com uma ligada, na volta ele pergunta se aquele tempo conta.
- **Levar os dados** numa planilha, ou numa cópia para abrir em outro aparelho.

Não existe conta nem servidor: tudo fica guardado no navegador de quem usa.

<img src="docs/celular.webp" width="560" alt="No celular, de dia e de noite">

## Atalhos

| Tecla | O que faz |
| --- | --- |
| `N` | nova tarefa |
| `Enter` com o campo vazio | começa a tarefa que acabou de entrar |
| `Espaço` | pausa ou continua |
| `1` a `9` | começa a tarefa dessa posição |
| `←` `→` | muda de dia |
| `Alt` + `↑` `↓` no nome da tarefa | muda a ordem |

## A conta do SGP

| Tempo | 10 min | 15 min | 20 min | 30 min | 45 min | 1h |
| --- | --- | --- | --- | --- | --- | --- |
| **SGP** | 0,1 | 0,25 | 0,4 | 0,5 | 0,75 | 1 |

Cada hora cheia vale 1, e o que sobra vai para a linha mais próxima da tabela. A conta é feita sobre o total do dia de cada tarefa.

## Rodar

Não tem build nem dependência para instalar. Basta servir a pasta:

```
python3 -m http.server 8080
```

Com `?exemplo` no endereço aparece uma semana cheia, sem guardar nada. Os testes pedem Node 20 ou mais novo:

```
node --test testes/*.test.js
```

Para publicar, o `Dockerfile` monta um nginx com o site. Publicado assim, com HTTPS, ele abre sem internet e pode ser instalado no celular.

## Onde está cada coisa

| Pasta | O que tem |
| --- | --- |
| `js/conta` | tempo, períodos, SGP e o que fica guardado, sem nada de tela |
| `js/areia` | as dez areias, a forma da garrafa e a pintura das camadas |
| `js/cena` | a garrafa em 3D, em WebGL puro |
| `js/tela` | cada parte da tela |
| `js/principal.js` | junta tudo |
| `publicar.sh`, `sw.js` | os endereços de cada publicação e o uso sem internet |

Sem 3D no aparelho, a garrafa aparece desenhada. Com "reduzir movimento" ligado, nada se mexe sozinho.

## Como era

A primeira versão é de julho de 2023, feita para controlar o tempo que ia para o SGP. O [código dela](https://github.com/skymarkos7/tiktimetask/tree/7605954) continua no histórico.

<img src="docs/como-era.webp" width="640" alt="A versão de 2023: uma tabela simples com as tarefas e outra com o histórico do dia">

## Licença

A letra é a [Gabarito](https://github.com/naipefoundry/gabarito), sob a SIL Open Font License. O texto está em `fontes/OFL.txt`.
