"""Define a conta apenas para esta execução; não grava a palavra-passe."""
import getpass, os, subprocess
from pathlib import Path
env=dict(os.environ)
env['IPTV_URL']=input('Endereço HTTPS do fornecedor: ').strip()
env['IPTV_USER']=getpass.getpass('Conta IPTV: ')
env['IPTV_PASSWORD']=getpass.getpass('Palavra-passe IPTV: ')
env['IPTV_CDN_HOSTS']=input('Domínios de vídeo autorizados (separados por vírgula): ').strip()
subprocess.run(['node','server.mjs'],cwd=Path(__file__).parent,env=env,check=True)
