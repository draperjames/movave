FROM ubuntu:22.04
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git innoextract libicu70 python3
RUN curl -fsSL https://github.com/PowerShell/PowerShell/releases/download/v7.5.4/powershell-7.5.4-linux-x64.tar.gz -o /tmp/pwsh.tar.gz \
    && mkdir /opt/pwsh \
    && tar xzf /tmp/pwsh.tar.gz -C /opt/pwsh \
    && chmod +x /opt/pwsh/pwsh \
    && rm /tmp/pwsh.tar.gz
