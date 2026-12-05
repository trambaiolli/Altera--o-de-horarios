require('dotenv').config();
const express = require('express');
const puppeteer = require('puppeteer');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '2mb' }));
app.use(express.static(__dirname));

async function gerarPdf(dados) {
  const browser = await puppeteer.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'networkidle0' });
    await page.evaluate((d) => window.aplicarDados(d), dados);
    await page.emulateMediaType('print');
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: 0, bottom: 0, left: 0, right: 0 }
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}

app.post('/gerar-pdf', async (req, res) => {
  try {
    const pdf = await gerarPdf(req.body);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="Alteracao-de-Horario.pdf"'
    });
    res.send(pdf);
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao gerar PDF: ' + err.message);
  }
});

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD
  }
});

app.post('/enviar-email', async (req, res) => {
  const { destinatario, inputs, chk } = req.body;
  if (!destinatario) {
    return res.status(400).json({ ok: false, erro: 'Destinatário não informado.' });
  }
  try {
    const pdf = await gerarPdf({ inputs, chk });
    await transporter.sendMail({
      from: process.env.GMAIL_USER,
      to: destinatario,
      subject: 'Solicitação de Alteração de Horário',
      text: 'Segue em anexo o formulário de solicitação de alteração de horário preenchido.',
      attachments: [{ filename: 'Alteracao-de-Horario.pdf', content: pdf }]
    });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
