# MF Fibral · Divulgação em Grupos

Extensão do Chrome para divulgar a MF Metalúrgica Fibral em grupos do Facebook: modelos prontos com imagem, campanhas em 3 passos e agenda. Tudo fica salvo só no navegador, sem conta e sem servidor.

Desenvolvido por [61labs.com.br](https://61labs.com.br/).

## Instalar

Guia ilustrado em PDF: [docs/guia-de-instalacao.pdf](docs/guia-de-instalacao.pdf).

1. Nesta página do GitHub, clique em **Code › Download ZIP** e extraia numa pasta fixa (por exemplo `Documentos/fibral-grupos`). Não apague nem mova essa pasta depois.
2. Abra `chrome://extensions` no Chrome e ligue o **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e escolha a pasta extraída (a que tem o arquivo `manifest.json`).
4. Clique no ícone MF na barra do Chrome: o painel abre na lateral.

Deixe o Facebook logado no mesmo perfil do Chrome.

## Usar

1. **Início › Importar**: traz os grupos em que você já participa.
2. **Nova divulgação**: escolha os modelos, confira os grupos e publique agora ou agende.
3. Acompanhe pela barra do topo e pelo histórico.

Telefone, WhatsApp, site e cidade ficam em **Ajustes › Empresa** e entram nos textos pelas variáveis `{telefone}`, `{whatsapp}`, `{site}`, `{link}`, `{cidade}` e `{empresa}`.

## Atualizações

A extensão procura versão nova neste repositório a cada 6 horas (ou em **Ajustes › Verificar agora**). Quando existe, aparece o aviso **Nova versão disponível** no topo do painel e um selo no ícone.

Ao clicar em **Atualizar agora**:

- na primeira vez, o Chrome pede a pasta da extensão: escolha a mesma pasta carregada em `chrome://extensions` e permita a edição;
- a extensão baixa só os arquivos que mudaram, confere cada um e reinicia sozinha. O painel fecha; é só abrir de novo.

Grupos, campanhas, modelos e ajustes são preservados.

## Registro de erros

Toda falha fica guardada em **Ajustes › Registro de erros**, com data, versão, a ação, o grupo e um retrato da página do Facebook no momento (endereço, idioma e rótulos dos botões visíveis). O ícone de Ajustes mostra um contador quando há erro novo.

**Baixar relatório** gera um arquivo `fibral-erros-AAAA-MM-DD.json` com os erros e o histórico recente. Envie esse arquivo para o suporte: é com ele que a correção sai na próxima atualização. O relatório não leva os textos dos modelos nem a lista completa de grupos; leva o nome e o endereço dos grupos em que houve falha.

## Publicar uma versão nova (desenvolvimento)

```
node ferramentas/publicar.mjs 1.2.0 "O que mudou" "Outra novidade"
```

O script grava a versão no `manifest.json`, registra as novidades em `NOVIDADES.md`, gera o `atualizacao.json` (lista de arquivos com sha256), cria o commit e a tag e envia para o GitHub. O texto das novidades é o que aparece para quem vai atualizar.

## Arquivos

| Arquivo | Função |
|---|---|
| `manifest.json` | Declaração da extensão (Manifest V3) |
| `background.js` | Executor das campanhas, limites diários, agenda e verificação de versão |
| `content.js` | Ações dentro do facebook.com (postar, engajar, entrar, convidar, ler grupos) |
| `panel.html` / `panel.css` / `panel.js` | Painel lateral |
| `update.js` | Atualização pelo GitHub |
| `util.js` | Funções compartilhadas, dados da empresa, repositório e assinatura |
| `seed.js` | Modelos prontos, páginas do site e lista de artes |
| `midia/` | 12 artes 1080×1080 |
| `atualizacao.json` | Versão publicada e lista de arquivos (gerado pelo script) |

## Manutenção

- O Facebook muda os rótulos dos botões de tempos em tempos. Se uma ação parar de funcionar, ajuste as expressões no topo de `content.js`.
- Limites diários baixos e pausas longas (Ajustes) reduzem o risco de o Facebook restringir a conta.
