using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Castelinho PDV")]
[assembly: AssemblyCompany("Pizzaria Castelinho")]
[assembly: AssemblyProduct("Castelinho PDV")]
[assembly: AssemblyVersion("0.4.9.0")]

internal static class Programa
{
    internal const string Nome = "Castelinho PDV";
    internal const string Registro = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\CastelinhoPDV";
    internal static readonly string Destino = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", Nome);
    internal static readonly string Menu = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), Nome);

    [STAThread]
    private static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try
        {
#if UNINSTALLER
            Desinstalar(args);
#else
            if (args.Length == 2 && args[0] == "--verificar-pacote")
            {
                string pasta = Path.GetFullPath(args[1]);
                string temporaria = Path.GetFullPath(Path.GetTempPath());
                if (!pasta.StartsWith(temporaria, StringComparison.OrdinalIgnoreCase) || Directory.Exists(pasta))
                    throw new Exception("A verificacao requer uma nova pasta temporaria.");
                Extrair(pasta);
                File.WriteAllText(Path.Combine(pasta, "verificacao-ok.txt"), "Pacote completo, extraido e validado.");
                return;
            }
            Application.Run(new TelaInstalacao());
#endif
        }
        catch (Exception erro)
        {
            if (args.Length == 2 && args[0] == "--verificar-pacote")
            {
                File.WriteAllText(args[1] + ".erro.txt", erro.ToString());
                Environment.ExitCode = 1;
                return;
            }
            MessageBox.Show(erro.Message, Nome, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Environment.ExitCode = 1;
        }
    }

    internal static void ConferirDestino(string caminho)
    {
        if (!String.Equals(Path.GetFullPath(caminho), Path.GetFullPath(Destino), StringComparison.OrdinalIgnoreCase))
            throw new Exception("Pasta de instalacao invalida.");
        if (Directory.Exists(caminho) && (File.GetAttributes(caminho) & FileAttributes.ReparsePoint) != 0)
            throw new Exception("A pasta de instalacao nao pode ser um redirecionamento.");
    }

    internal static void ConferirProgramaFechado()
    {
        if (Process.GetProcessesByName(Nome).Length > 0)
            throw new Exception("Feche o Castelinho PDV antes de continuar.");
    }

#if !UNINSTALLER
    private static void Extrair(string pasta)
    {
        Directory.CreateDirectory(pasta);
        string prefixo = Path.Combine(Path.GetTempPath(), "Castelinho-Extrair-");
        string trabalho = prefixo + Guid.NewGuid().ToString("N");
        Directory.CreateDirectory(trabalho);
        try
        {
            string ferramenta = Path.Combine(trabalho, "7za.exe");
            string pacote = Path.Combine(trabalho, "aplicativo.7z");
            foreach (var recurso in new[] { new[] { "7za.exe", ferramenta }, new[] { "aplicativo.7z", pacote } })
            {
                using (Stream origem = Assembly.GetExecutingAssembly().GetManifestResourceStream(recurso[0]))
                using (Stream destino = File.Create(recurso[1])) origem.CopyTo(destino);
            }
            // O arquivo e o extrator sao recursos do proprio instalador, gerados a partir do pacote local.
            var comando = new ProcessStartInfo(ferramenta, "x -y -bso0 -bsp0 -o\"" + pasta + "\" \"" + pacote + "\"") {
                UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true
            };
            using (Process processo = Process.Start(comando))
            {
                string erro = processo.StandardError.ReadToEnd();
                processo.WaitForExit();
                if (processo.ExitCode != 0) throw new Exception("Falha ao extrair o aplicativo: " + erro);
            }
            using (Stream origem = Assembly.GetExecutingAssembly().GetManifestResourceStream("7zip-LICENSE.txt"))
            using (Stream destino = File.Create(Path.Combine(pasta, "7zip-LICENSE.txt"))) origem.CopyTo(destino);
            using (Stream origem = Assembly.GetExecutingAssembly().GetManifestResourceStream("desinstalador.exe"))
            using (Stream destino = File.Create(Path.Combine(pasta, "Desinstalar Castelinho PDV.exe"))) origem.CopyTo(destino);
            foreach (string arquivo in new[] {
                "Castelinho PDV.exe",
                "Desinstalar Castelinho PDV.exe",
                @"resources\app\package.json",
                @"resources\app\out\main\index.js",
                @"resources\app\out\renderer\index.html",
                @"resources\app\out\renderer\logo-castelinho.png"
            })
            {
                if (!File.Exists(Path.Combine(pasta, arquivo)))
                    throw new Exception("Pacote incompleto. Arquivo ausente: " + arquivo);
            }
        }
        finally
        {
            if (Path.GetFullPath(trabalho).StartsWith(Path.GetFullPath(prefixo), StringComparison.OrdinalIgnoreCase))
                Directory.Delete(trabalho, true);
        }
    }

    internal static void Instalar()
    {
        ConferirDestino(Destino);
        ConferirProgramaFechado();
        string preparacao = Destino + ".preparando-" + Guid.NewGuid().ToString("N");
        string anterior = Destino + ".anterior-" + Guid.NewGuid().ToString("N");
        bool substituiu = false;
        try
        {
            Extrair(preparacao);
            if (Directory.Exists(Destino)) Directory.Move(Destino, anterior);
            Directory.Move(preparacao, Destino);
            substituiu = true;
            Directory.CreateDirectory(Menu);
            CriarAtalho(Path.Combine(Menu, Nome + ".lnk"), Path.Combine(Destino, Nome + ".exe"));
            CriarAtalho(Path.Combine(Menu, "Desinstalar " + Nome + ".lnk"), Path.Combine(Destino, "Desinstalar " + Nome + ".exe"));
            CriarAtalho(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Nome + ".lnk"), Path.Combine(Destino, Nome + ".exe"));
            using (RegistryKey chave = Registry.CurrentUser.CreateSubKey(Registro))
            {
                chave.SetValue("DisplayName", Nome);
                chave.SetValue("DisplayVersion", "0.4.9");
                chave.SetValue("Publisher", "Pizzaria Castelinho");
                chave.SetValue("InstallLocation", Destino);
                chave.SetValue("DisplayIcon", Path.Combine(Destino, Nome + ".exe") + ",0");
                chave.SetValue("UninstallString", "\"" + Path.Combine(Destino, "Desinstalar " + Nome + ".exe") + "\"");
                chave.SetValue("NoModify", 1, RegistryValueKind.DWord);
                chave.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                chave.SetValue("EstimatedSize", (int)(Directory.GetFiles(Destino, "*", SearchOption.AllDirectories).Sum(f => new FileInfo(f).Length) / 1024), RegistryValueKind.DWord);
            }
        }
        catch
        {
            if (substituiu && Directory.Exists(Destino)) { ConferirDestino(Destino); Directory.Delete(Destino, true); }
            if (Directory.Exists(anterior)) Directory.Move(anterior, Destino);
            throw;
        }
        finally
        {
            // Os caminhos sao criados a partir da pasta fixa de instalacao, com sufixo aleatorio.
            if (Directory.Exists(preparacao) && preparacao.StartsWith(Destino + ".preparando-", StringComparison.OrdinalIgnoreCase))
                Directory.Delete(preparacao, true);
        }
        if (Directory.Exists(anterior) && anterior.StartsWith(Destino + ".anterior-", StringComparison.OrdinalIgnoreCase))
        {
            try { Directory.Delete(anterior, true); } catch { /* Uma copia anterior nao impede a instalacao. */ }
        }
    }

    internal static Task InstalarEmSegundoPlano()
    {
        var concluido = new TaskCompletionSource<bool>();
        var tarefa = new System.Threading.Thread(() => {
            try { Instalar(); concluido.SetResult(true); }
            catch (Exception erro) { concluido.SetException(erro); }
        });
        tarefa.SetApartmentState(System.Threading.ApartmentState.STA);
        tarefa.IsBackground = true;
        tarefa.Start();
        return concluido.Task;
    }

    private static void CriarAtalho(string caminho, string programa)
    {
        Type shellType = Type.GetTypeFromProgID("WScript.Shell");
        dynamic shell = Activator.CreateInstance(shellType);
        dynamic atalho = shell.CreateShortcut(caminho);
        atalho.TargetPath = programa;
        atalho.WorkingDirectory = Destino;
        atalho.IconLocation = Path.Combine(Destino, Nome + ".exe") + ",0";
        atalho.Description = "Pedidos, caixa e estoque da Pizzaria Castelinho";
        atalho.Save();
        System.Runtime.InteropServices.Marshal.FinalReleaseComObject(atalho);
        System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shell);
    }
#else
    private static void Desinstalar(string[] args)
    {
        ConferirDestino(Destino);
        ConferirProgramaFechado();
        if (args.Length == 2 && args[0] == "--remover")
        {
            int pai;
            if (!Int32.TryParse(args[1], out pai)) throw new Exception("Desinstalacao invalida.");
            try
            {
                using (Process processo = Process.GetProcessById(pai))
                    if (!processo.WaitForExit(15000)) throw new Exception("Feche a janela anterior de desinstalacao e tente novamente.");
            }
            catch (ArgumentException) { /* O processo anterior ja terminou. */ }
            if (Directory.Exists(Destino)) Directory.Delete(Destino, true);
            string atalho = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Nome + ".lnk");
            if (File.Exists(atalho)) File.Delete(atalho);
            // Removemos somente os dois atalhos conhecidos; outros arquivos do usuario ficam preservados.
            foreach (string nome in new[] { Nome + ".lnk", "Desinstalar " + Nome + ".lnk" })
            {
                string item = Path.Combine(Menu, nome);
                if (File.Exists(item)) File.Delete(item);
            }
            if (Directory.Exists(Menu) && !Directory.EnumerateFileSystemEntries(Menu).Any()) Directory.Delete(Menu);
            Registry.CurrentUser.DeleteSubKeyTree(Registro, false);
            MessageBox.Show("O programa foi desinstalado.\nSeus dados e backups foram preservados.", Nome, MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }
        if (MessageBox.Show("Desinstalar o Castelinho PDV?\n\nSeus pedidos, cadastros e backups serao preservados.", Nome, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
        string copia = Path.Combine(Path.GetTempPath(), "Castelinho-Desinstalar-" + Guid.NewGuid().ToString("N") + ".exe");
        File.Copy(Assembly.GetExecutingAssembly().Location, copia);
        Process.Start(new ProcessStartInfo(copia, "--remover " + Process.GetCurrentProcess().Id) { UseShellExecute = true });
    }
#endif
}

#if !UNINSTALLER
internal sealed class TelaInstalacao : Form
{
    private readonly Button instalar = new Button();
    private readonly Label status = new Label();
    private readonly ProgressBar progresso = new ProgressBar();
    private bool trabalhando;

    internal TelaInstalacao()
    {
        Text = "Instalar Castelinho PDV";
        Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
        ClientSize = new Size(560, 405);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        BackColor = Color.FromArgb(247, 244, 238);
        Font = new Font("Segoe UI", 10);
        using (Stream imagem = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.png"))
        using (Image original = Image.FromStream(imagem))
        {
            PictureBox logo = new PictureBox { Image = new Bitmap(original), SizeMode = PictureBoxSizeMode.Zoom, Bounds = new Rectangle(25, 18, 130, 120) };
            Controls.Add(logo);
        }
        Controls.Add(new Label { Text = "Castelinho PDV", Font = new Font("Segoe UI", 23, FontStyle.Bold), ForeColor = Color.FromArgb(143, 42, 33), Bounds = new Rectangle(165, 40, 360, 50) });
        Controls.Add(new Label { Text = "Pedidos, caixa e estoque em um so lugar.", Bounds = new Rectangle(168, 94, 365, 45) });
        Controls.Add(new Label { Text = "Instalacao completa para este usuario do Windows.\nInclui os paineis da cozinha e a opcao de desinstalar.\nSeus dados existentes serao preservados.", Bounds = new Rectangle(30, 158, 505, 75) });
        Controls.Add(new Label { Text = "Pasta: " + Programa.Destino, Font = new Font("Segoe UI", 8), AutoEllipsis = true, Bounds = new Rectangle(30, 240, 505, 25) });
        status.Text = "Tudo pronto para instalar.";
        status.SetBounds(30, 273, 505, 28);
        progresso.SetBounds(30, 306, 505, 8);
        instalar.Text = "Instalar programa";
        if (Directory.Exists(Programa.Destino)) {
            Text = "Atualizar Castelinho PDV";
            instalar.Text = "Atualizar programa";
            status.Text = "Feche o PDV para atualizar. Seus dados serao preservados.";
        }
        instalar.SetBounds(335, 337, 200, 43);
        instalar.BackColor = Color.FromArgb(143, 42, 33);
        instalar.ForeColor = Color.White;
        instalar.FlatStyle = FlatStyle.Flat;
        instalar.Click += async (s, e) =>
        {
            if (instalar.Text == "Abrir Castelinho PDV")
            {
                Process.Start(Path.Combine(Programa.Destino, Programa.Nome + ".exe"));
                Close();
                return;
            }
            trabalhando = true;
            instalar.Enabled = false;
            progresso.Style = ProgressBarStyle.Marquee;
            status.Text = "Instalando. Aguarde...";
            try
            {
                await Programa.InstalarEmSegundoPlano();
                status.Text = "Instalacao concluida. O atalho esta na area de trabalho.";
                instalar.Text = "Abrir Castelinho PDV";
            }
            catch (Exception erro)
            {
                status.Text = "Nao foi possivel concluir. Tente novamente.";
                MessageBox.Show(this, erro.Message, Programa.Nome, MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            finally
            {
                trabalhando = false;
                instalar.Enabled = true;
                progresso.Style = ProgressBarStyle.Continuous;
                progresso.Value = instalar.Text == "Abrir Castelinho PDV" ? 100 : 0;
            }
        };
        Controls.AddRange(new Control[] { status, progresso, instalar });
        FormClosing += (s, e) => { if (trabalhando) e.Cancel = true; };
    }
}
#endif
