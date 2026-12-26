"""Genera REGISTRO.md: quién cambió qué y con qué agente, a partir de git."""
import subprocess
from datetime import datetime, timedelta, timezone

REPO = 'https://github.com/clubbasa/club-basa-acapulco'
ACAPULCO = timezone(timedelta(hours=-6))


def git(*args):
    return subprocess.check_output(['git', *args], text=True)


def agente(cuerpo, asunto):
    for linea in reversed(cuerpo.splitlines()):
        if linea.lower().startswith('agente:'):
            return linea.split(':', 1)[1].strip()
    texto = cuerpo.lower()
    if 'co-authored-by: claude' in texto or 'claude-session:' in texto:
        return 'Claude (deducido)'
    if 'muse/' in texto or 'muse/' in asunto.lower():
        return 'Lolo/Muse (deducido)'
    return 'sin identificar'


def celda(texto):
    return texto.replace('|', '/').replace('<', '&lt;').replace('@', '&#64;')


crudo = git('log', '--exclude=origin/registro', '--remotes', '--date-order', '--max-count=300',
            '--format=%H%x1f%ct%x1f%an%x1f%s%x1f%B%x1e')
filas = ['# Registro de cambios', '',
         'Se actualiza solo. «Deducido» significa que el commit no traía la línea `Agente:`. '
         'La cuenta es la de GitHub: varios agentes pueden usar la misma.', '',
         '| Fecha (Acapulco) | Cuenta | Agente | Cambio |', '|---|---|---|---|']
for registro in crudo.split('\x1e'):
    if not registro.strip():
        continue
    sha, hora, autor, asunto, cuerpo = registro.strip('\n').split('\x1f', 4)
    fecha = datetime.fromtimestamp(int(hora), ACAPULCO).strftime('%Y-%m-%d %H:%M')
    filas.append(f'| {fecha} | {celda(autor)} | {celda(agente(cuerpo, asunto))} '
                 f'| [{celda(asunto)}]({REPO}/commit/{sha}) |')
print('\n'.join(filas))
