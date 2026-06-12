# 🎫 Discord Ticket Bot

Bot de sistema de tickets para Discord, desenvolvido com **Discord.js v14** e **MongoDB**.

## ✨ Funcionalidades

- 🎫 **Sistema de Tickets Completo** — Abertura, gerenciamento e fechamento de tickets
- 📂 **Categorias Configuráveis** — Múltiplas categorias com emoji, descrição e cargos
- 🛡️ **Painel da Staff** — Assumir, liberar, adicionar usuários e gerenciar tickets
- 📄 **Transcrição Automática** — Gerada ao fechar ou excluir tickets
- 📬 **DM ao Fechar** — Notificação automática com transcrição para o usuário
- 📋 **Sistema de Logs** — Log de todas as ações em canal dedicado
- ⚙️ **Configuração via Discord** — Tudo configurável por slash commands
- 📊 **Estatísticas** — Stats gerais do servidor e por usuário

---

## 🚀 Instalação

### Pré-requisitos
- Node.js 18+
- MongoDB (local ou [MongoDB Atlas](https://www.mongodb.com/atlas) gratuito)
- Bot criado no [Discord Developer Portal](https://discord.com/developers/applications)

### 1. Clone e instale dependências

```bash
git clone <repo>
cd discord-ticket-bot
npm install
```

### 2. Configure o `.env`

```bash
cp .env.example .env
```

Edite o arquivo `.env`:

```env
DISCORD_TOKEN=seu_token_aqui
CLIENT_ID=client_id_do_bot
GUILD_ID=id_do_servidor       # Para deploy de comandos apenas neste servidor (mais rápido)
MONGODB_URI=mongodb+srv://...  # Sua URI do MongoDB
```

### 3. Configure o bot no Discord Developer Portal

No portal, vá em **Bot** e ative os Privileged Gateway Intents:
- ✅ `SERVER MEMBERS INTENT`
- ✅ `MESSAGE CONTENT INTENT`

Em **OAuth2 > URL Generator**, selecione:
- Scopes: `bot`, `applications.commands`
- Bot Permissions: `Administrator` (ou permissões específicas abaixo)

**Permissões mínimas necessárias:**
- Manage Channels, Manage Roles, View Channels, Send Messages, Manage Messages, Read Message History, Attach Files, Embed Links

### 4. Faça deploy dos comandos

```bash
npm run deploy
```

### 5. Inicie o bot

```bash
npm start

# Desenvolvimento com auto-reload:
npm run dev
```

---

## ⚙️ Configuração Inicial no Discord

Após o bot entrar no servidor, use estes comandos como administrador:

### 1. Configurar cargos de staff
```
/config staff cargo:@Suporte acao:Adicionar como Staff
/config staff cargo:@Moderador acao:Adicionar como Admin
```

### 2. Configurar canais de logs
```
/config canais logs:#ticket-logs transcricoes:#transcricoes
```

### 3. Criar categorias
```
/config categoria acao:Adicionar nome:Suporte Geral emoji:🎫 descricao:Dúvidas gerais
/config categoria acao:Adicionar nome:Financeiro emoji:💰 descricao:Pagamentos e cobranças
/config categoria acao:Adicionar nome:Bugs emoji:🐛 descricao:Reportar problemas
```

### 4. Enviar painel de tickets
```
/painel enviar canal:#abrir-ticket
```

---

## 📋 Comandos

### Usuários
| Comando | Descrição |
|---------|-----------|
| `/ticket` | Abrir um novo ticket |
| `/stats` | Ver suas estatísticas |
| `/ajuda` | Exibir lista de comandos |

### Staff
| Comando | Descrição |
|---------|-----------|
| `/add @usuario` | Adicionar usuário ao ticket |
| `/remove @usuario` | Remover usuário do ticket |
| `/renomear <nome>` | Renomear canal do ticket |
| `/tickets [filtro]` | Listar tickets (abertos/fechados/sem responsável) |
| `/stats @usuario` | Ver stats de qualquer usuário |

### Admin
| Comando | Descrição |
|---------|-----------|
| `/config painel` | Painel de configuração visual |
| `/config ver` | Ver todas as configurações |
| `/config staff` | Gerenciar cargos de staff/admin |
| `/config canais` | Configurar logs e transcrições |
| `/config categoria` | Adicionar/remover/listar categorias |
| `/config geral` | Máx. tickets, DM no fechamento, etc. |
| `/painel enviar` | Enviar painel de abertura |
| `/painel atualizar` | Atualizar painel existente |

---

## 🎛️ Botões nos Tickets

### Painel do Usuário
| Botão | Ação |
|-------|------|
| 🔒 Fechar Ticket | Abre modal para inserir motivo e fecha |
| 🛡️ Painel da Staff | Exibe painel de gerenciamento (staff only) |

### Painel da Staff
| Botão | Ação |
|-------|------|
| 🛡️ Assumir / 🔓 Liberar | Reivindica ou libera o ticket |
| ➕ Adicionar | Adiciona usuário via ID |
| 📄 Transcrição | Gera arquivo .txt da conversa |
| 🔒 Fechar | Fecha o ticket com motivo |
| 🗑️ Excluir | Excluir canal permanentemente |

### Após Fechamento
| Botão | Ação |
|-------|------|
| 🔓 Reabrir | Reabre o ticket |
| 🗑️ Excluir | Excluir permanentemente |

---

## 📁 Estrutura do Projeto

```
discord-ticket-bot/
├── src/
│   ├── commands/           # Slash commands
│   │   ├── ticket.js       # Abrir ticket
│   │   ├── config.js       # Configuração completa
│   │   ├── painel.js       # Gerenciar painel
│   │   ├── tickets.js      # Listar tickets
│   │   ├── stats.js        # Estatísticas
│   │   ├── add.js          # Adicionar usuário
│   │   ├── remove.js       # Remover usuário
│   │   ├── renomear.js     # Renomear canal
│   │   └── ajuda.js        # Ajuda
│   ├── events/             # Event handlers
│   │   ├── ready.js        # Bot pronto
│   │   ├── interactionCreate.js  # Router principal
│   │   ├── buttonHandler.js      # Ações dos botões
│   │   ├── selectHandler.js      # Select menus
│   │   └── modalHandler.js       # Modals (fechar, adicionar)
│   ├── handlers/           # Carregadores
│   │   ├── commandHandler.js
│   │   └── eventHandler.js
│   ├── models/             # Schemas MongoDB
│   │   ├── GuildConfig.js  # Config do servidor
│   │   └── Ticket.js       # Dados do ticket
│   ├── utils/
│   │   └── ticketUtils.js  # Funções utilitárias
│   ├── embeds/
│   │   └── index.js        # Embeds padronizadas
│   ├── index.js            # Entry point
│   └── deploy-commands.js  # Script de deploy
├── .env.example
├── package.json
└── README.md
```

---

## 🗄️ MongoDB com Atlas (gratuito)

1. Crie conta em [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Crie um cluster gratuito (M0)
3. Em **Database Access**, crie um usuário com senha
4. Em **Network Access**, adicione `0.0.0.0/0` (ou seu IP)
5. Em **Connect**, copie a URI e coloque no `.env`

```env
MONGODB_URI=mongodb+srv://usuario:senha@cluster.xxxxx.mongodb.net/ticketbot
```

---

## 🔧 Variáveis de Ambiente

| Variável | Descrição | Obrigatório |
|----------|-----------|-------------|
| `DISCORD_TOKEN` | Token do bot | ✅ |
| `CLIENT_ID` | Client ID da aplicação | ✅ |
| `GUILD_ID` | ID do servidor (deploy de comandos) | ❌ |
| `MONGODB_URI` | URI de conexão MongoDB | ✅ |
