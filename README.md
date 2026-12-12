# LUMIN AI VOD

Cliente **privado e local** em português de Portugal para uma conta IPTV compatível com XUI/Xtream. Não inclui vídeos, links de transmissão, utilizadores nem palavras-passe. O catálogo vem do fornecedor; nada é copiado para GitHub ou Drive. Usa apenas contas e conteúdo para os quais tens autorização.

## Começar

1. Instala Node.js 22+ e Python 3, descompacta a pasta e executa `python iniciar.py` (em Windows, `py iniciar.py`).
2. Introduz localmente a origem HTTPS, utilizador, palavra-passe **atual** e os domínios de vídeo que o teu operador confirmar. Não uses HTTP nem desatives a validação de certificados.
3. Abre <http://127.0.0.1:8077> no mesmo computador. Escolhe um filme ou abre uma série para ver os episódios. Pesquisa, favorito e posição de reprodução ficam no navegador local.
4. Fecha o terminal quando terminares. Para executar os testes: `npm test`. Não há dependências npm.

O leitor depende dos formatos que o navegador suporta; MKV e alguns codecs de áudio ou vídeo podem não abrir. Sem transcodificação, sem descarregar catálogo inteiro e sem retransmitir para outras pessoas. As credenciais são usadas no servidor local, nunca pela interface. O servidor só escuta em loopback e recusa outros nomes de anfitrião e pedidos cross-site. Não o exponhas com túneis, reverse proxies ou redirecionamento de portas.

## GitHub e alojamento

Cria um repositório **privado** novo, sem afetar outros projetos. Adiciona só o código desta pasta, nunca credenciais ou vídeos. Para este cliente, o computador local é o alojamento a custo adicional zero. GitHub guarda o código, não executa esta API. GitHub Pages não serve o backend. A versão atual não foi desenhada para expor a API por um domínio público, Netlify ou LAN. Acesso remoto exigiria autenticação própria, configuração HTTPS e autorização expressa do fornecedor para a modalidade usada.
