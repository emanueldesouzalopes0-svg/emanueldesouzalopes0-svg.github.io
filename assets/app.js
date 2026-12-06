const dias = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
const meses = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];

function atualizarRelogio() {
  const agora = new Date();
  document.getElementById('hora').textContent = agora.toLocaleTimeString('pt-BR');
  document.getElementById('data').textContent = `${dias[agora.getDay()]}, ${agora.getDate()} DE ${meses[agora.getMonth()]} DE ${agora.getFullYear()}`;
}

atualizarRelogio();
setInterval(atualizarRelogio, 1000);
setInterval(() => {
  const lat = 36 + Math.floor(Math.random() * 14);
  document.getElementById('latencia').textContent = lat + ' ms';
}, 3000);
