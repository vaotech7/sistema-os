const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));

app.use((req, res, next) => {
  res.setHeader('ngrok-skip-browser-warning', 'true');
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

const DATA_FILE = path.join(__dirname, 'os.json');
const USERS_FILE = path.join(__dirname, 'users.json');
const LOG_FILE = path.join(__dirname, 'access_log.json');

function lerOS() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')); } catch(e) { return []; }
}
function salvarOS(os) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(os, null, 2));
}
function lerUsers() {
  try { return JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8')); } catch(e) {
    return [
      { id: 1, nome: 'Admin', login: 'admin', senha: '1234', perfil: 'admin' },
      { id: 2, nome: 'Tecnico', login: 'tecnico', senha: '1234', perfil: 'tecnico' }
    ];
  }
}
function salvarUsers(u) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(u, null, 2));
}
function lerLogs() {
  try { return JSON.parse(fs.readFileSync(LOG_FILE, 'utf-8')); } catch(e) { return []; }
}
function salvarLog(entry) {
  const logs = lerLogs();
  logs.push(entry);
  fs.writeFileSync(LOG_FILE, JSON.stringify(logs, null, 2));
}

// LOGIN
app.post('/api/login', (req, res) => {
  const users = lerUsers();
  const user = users.find(u => u.login === req.body.login && u.senha === req.body.senha);
  if (!user) {
    salvarLog({ login: req.body.login, status: 'falhou', quando: new Date().toLocaleString('pt-BR'), ip: req.ip });
    return res.status(401).json({ erro: 'Login ou senha incorretos' });
  }
  salvarLog({ login: user.login, nome: user.nome, perfil: user.perfil, status: 'ok', quando: new Date().toLocaleString('pt-BR'), ip: req.ip });
  res.json({ id: user.id, nome: user.nome, perfil: user.perfil, login: user.login });
});

// USUARIOS
app.get('/api/usuarios', (req, res) => res.json(lerUsers()));
app.post('/api/usuarios', (req, res) => {
  const users = lerUsers();
  const novo = {
    id: users.length ? users[users.length - 1].id + 1 : 1,
    nome: req.body.nome,
    login: req.body.login,
    senha: req.body.senha,
    perfil: req.body.perfil || 'tecnico'
  };
  users.push(novo);
  salvarUsers(users);
  res.json(novo);
});
app.delete('/api/usuarios/:id', (req, res) => {
  let users = lerUsers();
  users = users.filter(u => u.id != req.params.id);
  salvarUsers(users);
  res.json({ sucesso: true });
});

// OS
app.get('/api/os', (req, res) => res.json(lerOS()));

app.post('/api/os', (req, res) => {
  const osList = lerOS();
  const newOS = {
    id: osList.length ? osList[osList.length - 1].id + 1 : 1,
    cliente: req.body.cliente,
    telefone: req.body.telefone,
    tecnico: req.body.tecnico,
    tecnico_nome: req.body.tecnico_nome || req.body.tecnico,
    servico: req.body.servico,
    descricao: req.body.descricao,
    endereco: req.body.endereco || '',
    hora: req.body.hora || new Date().toLocaleString(),
    hora_agendada: req.body.hora_agendada || '',
    prioridade: req.body.prioridade || 'normal',
    status: 'aberta',
    criado_em: new Date().toLocaleString(),
    assinatura: null,
    fotos: [],
    observacao: '',
    hora_inicio: '',
    hora_fim: '',
    historico: [{ acao: 'OS criada', por: req.body.criado_por || 'admin', quando: new Date().toLocaleString() }]
  };
  osList.push(newOS);
  salvarOS(osList);
  res.json(newOS);
});

app.patch('/api/os/:id/status', (req, res) => {
  const osList = lerOS();
  const os = osList.find(o => o.id == req.params.id);
  if (!os) return res.status(404).json({ erro: 'OS nao encontrada' });
  const statusAnterior = os.status;
  os.status = req.body.status || os.status;
  if (req.body.observacao) os.observacao = req.body.observacao;
  if (req.body.hora_inicio) os.hora_inicio = req.body.hora_inicio;
  if (req.body.hora_fim) os.hora_fim = req.body.hora_fim;
  if (req.body.data_servico) os.data_servico = req.body.data_servico;
  if (!os.historico) os.historico = [];
  os.historico.push({ acao: 'Status: ' + statusAnterior + ' -> ' + os.status, por: req.body.por || 'tecnico', quando: new Date().toLocaleString() });
  salvarOS(osList);
  res.json(os);
});

app.patch('/api/os/:id/andamento', (req, res) => {
  const osList = lerOS();
  const os = osList.find(o => o.id == req.params.id);
  if (!os) return res.status(404).json({ erro: 'OS nao encontrada' });
  os.status = 'andamento';
  if (!os.historico) os.historico = [];
  os.historico.push({ acao: 'Tecnico iniciou atendimento', por: req.body.por || 'tecnico', quando: new Date().toLocaleString() });
  salvarOS(osList);
  res.json(os);
});

app.patch('/api/os/:id/editar', (req, res) => {
  const osList = lerOS();
  const os = osList.find(o => o.id == req.params.id);
  if (!os) return res.status(404).json({ erro: 'OS nao encontrada' });
  const campos = ['cliente','telefone','endereco','servico','descricao','hora_agendada','prioridade'];
  campos.forEach(c => { if (req.body[c] !== undefined) os[c] = req.body[c]; });
  if (!os.historico) os.historico = [];
  os.historico.push({ acao: 'OS editada', por: req.body.por || 'admin', quando: new Date().toLocaleString() });
  salvarOS(osList);
  res.json(os);
});

app.patch('/api/os/:id/assinatura', (req, res) => {
  const osList = lerOS();
  const os = osList.find(o => o.id == req.params.id);
  if (!os) return res.status(404).json({ erro: 'OS nao encontrada' });
  os.assinatura = req.body.assinatura;
  salvarOS(osList);
  res.json(os);
});

app.patch('/api/os/:id/foto', (req, res) => {
  const osList = lerOS();
  const os = osList.find(o => o.id == req.params.id);
  if (!os) return res.status(404).json({ erro: 'OS nao encontrada' });
  if (!os.fotos) os.fotos = [];
  os.fotos.push(req.body.foto);
  salvarOS(osList);
  res.json(os);
});

app.delete('/api/os/:id', (req, res) => {
  let osList = lerOS();
  osList = osList.filter(o => o.id != req.params.id);
  salvarOS(osList);
  res.json({ sucesso: true });
});

// CHAT
app.get('/api/os/:id/chat', (req, res) => {
  const osList = lerOS();
  const os = osList.find(o => o.id == req.params.id);
  if (!os) return res.status(404).json([]);
  res.json(os.chat || []);
});

app.post('/api/os/:id/chat', (req, res) => {
  const osList = lerOS();
  const os = osList.find(o => o.id == req.params.id);
  if (!os) return res.status(404).json({ erro: 'OS nao encontrada' });
  if (!os.chat) os.chat = [];
  const msg = {
    de: req.body.de,
    perfil: req.body.perfil,
    texto: req.body.texto,
    quando: new Date().toLocaleString('pt-BR')
  };
  os.chat.push(msg);
  salvarOS(osList);
  res.json(msg);
});

// LOG DE ACESSO
app.get('/api/logs', (req, res) => res.json(lerLogs().reverse()));
app.delete('/api/logs/limpar', (req, res) => { fs.writeFileSync(LOG_FILE, '[]'); res.json({ sucesso: true }); });

app.listen(PORT, '0.0.0.0', () => {
  console.log('Servidor rodando na porta ' + PORT);
});