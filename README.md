# [![Agent Czesiek — AI Evolution Polska](docs/assets/czesiek/0.18/agent-czesiek.png)](https://aievolutionpolska.pl)

**Agent Czesiek** to polski asystent na Windows, macOS i Linux. Napisz polecenie lub powiedz, czego potrzebujesz. Możesz kontynuować rozmowę, gdy Czesiek sprawdza źródła, przygotowuje dokument albo rozdziela zadania między agentów.

**[Pobierz wydanie testowe 0.18.0-rc.2](https://github.com/aievolutionpl/AGENT_CZESIEK/releases/tag/v0.18.0-rc.2)** · [Pierwszy start](#pierwsze-uruchomienie) · [Klucze API](#jakie-api-podłączyć) · [Jak to działa](#jak-to-działa) · [Pomoc](#rozwiązywanie-problemów)

[![Workspace Cześka. Po lewej menu, na środku przycisk Porozmawiaj, na dole pole na pierwszą wiadomość](docs/assets/czesiek/0.18/workspace.png)](docs/assets/czesiek/0.18/workspace.png)

## Pierwsze uruchomienie

**Na początek wystarczy jeden model do zadań.** Jeśli masz konto ChatGPT z dostępem do Codex, możesz zacząć od logowania. Druga prosta opcja to własny klucz OpenRouter. Mikrofon, poczta, dostęp do dysku i dodatkowe integracje mogą poczekać.

1. **Pobierz instalator** z sekcji **Assets** w [wydaniu 0.18.0-rc.2](https://github.com/aievolutionpl/AGENT_CZESIEK/releases/tag/v0.18.0-rc.2). Pliki zachowały wcześniejszą nazwę `AI-Evolution-Jarvis`. W menu aplikacji szukaj **Agent Czesiek**.
2. **Uruchom Cześka** i kliknij logo. Gdy pojawi się wybór silnika, wybierz **Przygotuj nowego współpracownika**. Własną instalację Hermesa możesz wskazać przez **Mam już Hermesa**. Czesiek zachowuje oddzielny profil.
3. **Wybierz model pracy** w kreatorze lub później w **Ustawienia → Dostawcy**. Zaloguj się albo zapisz klucz wybranego dostawcy. Do zadań takich jak wyszukiwanie wybierz model z obsługą narzędzi.
4. **Sprawdź tekst.** W **Workspace** wpisz poniższe polecenie i naciśnij Enter.

> Ułóż plan 30-minutowego spotkania o nowej stronie internetowej. Podziel spotkanie na trzy części. Ostatnie 5 minut zostaw na decyzje. Pokaż plan w tabeli.

Jeżeli dostaniesz plan na łącznie 30 minut, działa podstawowa rozmowa. Dopiero teraz dodaj [głos](#rozmowa-głosowa) lub [usługi potrzebne do pracy](#integracje-i-przeglądarka).

<details>
<summary><strong>Który plik pobrać i jak sprawdzić instalator?</strong></summary>

| Komputer | Wybierz |
| --- | --- |
| Windows x64 | `win-x64.exe` do zwykłej instalacji lub `win-x64.msi` do wdrożenia pakietu MSI. Pełny instalator zawiera środowisko uruchomieniowe. |
| Mac z procesorem Apple M | `mac-arm64.dmg`. Otwórz obraz i przeciągnij aplikację do Applications. |
| Mac z procesorem Intel | `mac-x64.dmg`. Typ procesora sprawdzisz w menu Apple → Ten Mac. |
| Linux x64 | `.AppImage`, `.deb` lub `.rpm` zgodnie z dystrybucją. Przy pierwszym uruchomieniu zapewnij dostęp do internetu. |

To wersja testowa. Sprawdź stan podpisów w `release-manifest.json` i porównaj sumę pliku z `SHA256SUMS.txt` z tego samego wydania. W katalogu z pobranym plikiem uruchom odpowiednie polecenie, podając jego nazwę.

| System | Polecenie |
| --- | --- |
| Windows, PowerShell | `Get-FileHash -Algorithm SHA256 -LiteralPath ".\nazwa-pliku.exe"` |
| macOS | `shasum -a 256 "nazwa-pliku.dmg"` |
| Linux | `sha256sum "nazwa-pliku.AppImage"` |

Jeśli suma się różni, przerwij instalację. Przy aktualizacji zrób kopię profilu i ważnych notatek. [Instalacja, lokalizacje danych i wybór silnika](docs/CZESIEK_INSTALLATION.md).

</details>

## Jakie API podłączyć

Klucz API pozwala aplikacji korzystać z Twojego konta u dostawcy. **Wybierz jeden sposób dostępu do modelu zadań** i dołączaj kolejne usługi w miarę potrzeb. Dostawcy mogą pobierać opłaty za tekst, dźwięk i wywołania narzędzi. Sprawdź saldo oraz limity, szczególnie przed uruchomieniem kilku agentów równolegle.

| Chcę… | Co przygotować | Gdzie ustawić |
| --- | --- | --- |
| Pisać i zlecać zadania przez ChatGPT | Konto z dostępem do Codex. W tym trybie nie wpisujesz klucza API. | **Ustawienia → Dostawcy → ChatGPT / Codex** |
| Wybierać modele różnych firm | [Klucz OpenRouter](https://openrouter.ai/keys) (`OPENROUTER_API_KEY`) | **Integracje → Klucze API → Wklej klucz modelu** |
| Korzystać bezpośrednio z jednego dostawcy | Jeden klucz od [OpenAI](https://platform.openai.com/api-keys), [Google Gemini](https://aistudio.google.com/apikey) lub [Anthropic](https://console.anthropic.com/settings/keys) | **Ustawienia → Dostawcy** |
| Rozmawiać na żywo | [Gemini Live](https://aistudio.google.com/apikey) lub [OpenAI Realtime](https://platform.openai.com/api-keys) z dostępem do modelu audio | **Ustawienia → Głos** |
| Słuchać odpowiedzi w wybranym głosie | Opcjonalny [klucz ElevenLabs](https://elevenlabs.io/app/settings/api-keys) do syntezy mowy | **Ustawienia → Głos → ElevenLabs** |
| Czytać Gmail, Kalendarz lub Dysk | Klient OAuth w [Google Cloud](https://console.cloud.google.com/apis/credentials), logowanie i zgoda na wybrane usługi | **Integracje → Google** |

**Najprostszy zestaw z głosem** to logowanie ChatGPT lub klucz OpenRouter do zadań oraz klucz Gemini do rozmów Live. Możesz też użyć OpenAI API do obu funkcji, jeśli projekt ma odpowiednie uprawnienia. [Rozliczenia ChatGPT i OpenAI API są osobne](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform). Klucz Gemini nie daje dostępu do Gmaila.

<details>
<summary><strong>Jak podłączyć ChatGPT lub OpenRouter krok po kroku?</strong></summary>

![Zakładka Klucze API z logowaniem ChatGPT i przyciskiem Wklej klucz modelu](docs/assets/czesiek/0.18/keys.png)

**ChatGPT / Codex**

1. Wybierz logowanie ChatGPT w kreatorze lub w **Dostawcach**. Jeśli pojawi się prośba o włączenie logowania kodem urządzenia, sprawdź ustawienia bezpieczeństwa konta ChatGPT. Na koncie firmowym tę opcję może kontrolować administrator.
2. Wprowadź kod wygenerowany przez Cześka wyłącznie na stronie OpenAI otwartej w ramach własnego logowania. Wróć do aplikacji po zatwierdzeniu. [Instrukcja logowania Codex](https://developers.openai.com/codex/auth/).
3. Otwórz nową rozmowę i wyślij polecenie testowe.

**OpenRouter**

1. Na [stronie kluczy](https://openrouter.ai/keys) utwórz osobny klucz dla Cześka. Ustaw limit wydatków i sprawdź, czy masz dostęp do wybranego modelu.
2. W **Integracje → Klucze API** wybierz **Wklej klucz modelu**, odszukaj OpenRouter, wklej klucz w przeznaczone do tego pole i zapisz.
3. W Workspace otwórz **Opcje rozmowy → Model zadań**. Kliknij **Odśwież listę** i **Wszystkie modele**. Lista zależy od profilu i aktywnego połączenia. Wybierz model, a następnie wyślij polecenie testowe.

</details>

> **Chroń klucze i kody logowania.** Klucze wpisuj wyłącznie w ustawieniach dostawcy. Nie wklejaj ich do rozmowy, zgłoszeń ani repozytorium. Przy zdalnym połączeniu ustawienia profilu zapisuje zdalny silnik. Po zapisaniu klucza wykonaj próbne zapytanie, żeby potwierdzić dostęp do modelu.

## Jak to działa

Wyobraź sobie, że masz dwa cenniki i potrzebujesz rekomendacji przed spotkaniem. Wklej ich publiczne adresy i poproś Cześka o porównanie.

> Porównaj te dwa plany dla pięciu użytkowników. Sprawdź koszty miesięczne, limity i datę obowiązywania cen. Podaj linki. Jeśli brakuje danych, zaznacz to w tabeli. Niczego nie kupuj.

| Etap | Co się dzieje | Gdzie zajrzeć |
| --- | --- | --- |
| 1. Rozmowa | Czesiek przyjmuje wiadomość lub wypowiedź. Może dopytać np. o walutę i okres rozliczeniowy. | **Workspace** |
| 2. Wykonanie | Silnik Hermes przekazuje modelowi zadanie i dostępne narzędzia. Jeśli włączysz przeglądarkę, agent może odczytać wskazane strony. | **Zadania** i przebieg rozmowy |
| 3. Podział pracy | Przy dostępnym delegowaniu Czesiek może zlecić osobnym agentom sprawdzenie obu ofert równolegle. | **Agenci → Praca agentów** |
| 4. Wynik | W rozmowie dostajesz zestawienie albo informację, czego nie udało się sprawdzić. Otwórz źródła i porównaj ceny przed decyzją. | **Workspace** i **Rozmowy** |

### Rozmowa głosowa

1. Otwórz **Ustawienia → Głos** i wybierz **Gemini Live** albo **OpenAI Realtime**.
2. Kliknij **Uzyskaj klucz u dostawcy**, wróć z kluczem do wskazanego pola i wybierz **Zapisz klucz**. Posłuchaj próbki i wybierz głos.
3. W **Ustawienia → Czy wszystko działa?** sprawdź mikrofon, głośnik i połączenie. Pozwól aplikacji korzystać z mikrofonu w ustawieniach systemu.
4. Wróć do **Workspace**, kliknij **Porozmawiaj** i powiedz „Cześku, pomóż mi przygotować spotkanie”. Zmiana dostawcy obowiązuje od następnej rozmowy.

![Panel Głos z wyborem Gemini Live, OpenAI Realtime lub ElevenLabs, polem na klucz i próbkami](docs/assets/czesiek/0.18/voice.png)

Kula reaguje na słuchanie, pracę i odpowiedź. Po rozpoczęciu zadania zmniejsza się, aby zostawić więcej miejsca na rozmowę. Podczas pracy możesz przerwać wypowiedź lub zapytać „Cześku, jak idzie?”. Raporty Live czekają na przerwę w mówieniu. Status i wynik sprawdzisz również w aplikacji.

**ElevenLabs** czyta odpowiedzi w trybie klasycznym. Rozpoznawanie mowy konfigurujesz wtedy oddzielnie. [Pełna instrukcja głosu i nazwy kluczy](docs/GLOS_I_DOSTAWCY.md).

### Agenci i subagenci

Wybierz **Agenci**, znajdź rolę i wpisz cel. **Przygotuj zadanie** otwiera szkic w nowej rozmowie. Przeczytaj go, popraw i wyślij. Podczas realizacji obserwuj **Pracę agentów**. Rola określa sposób pracy. Dostęp do kont i narzędzi zależy od osobno nadanych uprawnień.

![Biuro agentów. Gotowe role Mai, Kuby, Igi i Oli oraz tworzenie własnego agenta](docs/assets/czesiek/0.18/agents.png)

- **Iga · Analiza** może porównać oferty. **Kuba · Sprzedaż** przygotuje pytania do dostawcy. **Maja · Marketing** pomoże opisać wybrany produkt.
- **Przeglądarka · Weryfikacja źródeł** ma instrukcję sprawdzania stron i oddawania linków wraz z informacją o brakujących danych.
- **Utwórz własnego agenta** pozwala określić rolę, dział, instrukcje i umiejętności. Jeśli kilka razy w tygodniu robisz taki sam raport, zapisz jego układ jako [własną umiejętność](docs/SKILLS_AND_ASSISTANT.md).

### Integracje i przeglądarka

W **Integracjach** wpisz nazwę usługi lub wybierz **Pokaż wszystkie**. Katalog Hermes MCP w tym wydaniu zawiera **68 pozycji**. MCP to sposób udostępniania agentowi narzędzi z innych aplikacji. Wybierz **Konfiguruj**, sprawdź wymagania, a następnie zatwierdź instalację wybranego połączenia. Niektóre usługi wymagają logowania, klucza lub dodatkowego oprogramowania.

![Integracje z poziomami zgód dla Google i katalogiem Hermes MCP, w tym Exa, OpenAI Docs i Cloudflare Docs](docs/assets/czesiek/0.18/connections.png)

- **Wyszukiwanie i dokumentacja.** Nowe połączenia to [Exa Search](https://exa.ai/docs/get-started/exa-mcp), [OpenAI Docs](https://developers.openai.com/learn/docs-mcp) i [Cloudflare Docs](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/). Zapytania trafiają do wybranej usługi. Wariant Exa bez klucza ma limit zapytań.
- **Google Workspace.** Wskaż plik klienta OAuth w kreatorze, zaloguj się i kliknij **Przetestuj**. Sprawdź osobno Gmail, Kalendarz oraz Dysk. Na początek wybierz **Tylko czyta**. Opcja **Działa po zgodzie** wymaga potwierdzenia zapisu. Te poziomy dotyczą Google.
- **Przeglądarka.** W ustawieniach przeglądarki kliknij **Otwórz przeglądarkę**. Czesiek użyje własnego profilu Chromium. Do otwarcia stron publicznych nie musisz logować się do Google ani importować prywatnego profilu.
- **API Agenta Cześka** służy do połączenia innych programów z Cześkiem. Możesz pominąć tę zakładkę, jeśli pracujesz w aplikacji desktopowej.

## Co nowego w 0.18.0-rc.2

- Nowy ekran startowy, czytelniejszy widok aktywnego zadania i animacja uwzględniająca systemowe ograniczenie ruchu.
- Rozmowa Live podczas pracy Hermesa, obsługa przerwań i raporty o trwających zadaniach.
- Wyszukiwanie i odświeżanie modeli w bieżącym profilu, katalog MCP w Integracjach oraz osobne okno przeglądarki.
- Opcjonalny [Hermes 1.0.4](https://github.com/NousResearch/hermes-agent/releases/tag/v1.0.4) jako dodatkowy wykonawca przez ACP. Wbudowany silnik Cześka nadal obsługuje codzienną pracę.

Zrzuty pokazują polski interfejs na profilu testowym. Dostępność modeli, usług i funkcji głosowych zależy od konta, uprawnień i konfiguracji urządzenia.

## Pamięć i prywatność

**Rozmowy** przechowują historię sesji. **Pamięć i mapa wiedzy** pozwala pracować z notatkami Markdown połączonymi odnośnikami `[[...]]`. Domyślny katalog to `Documents/Czesiek Vault`. Sprawdź aktywny profil i [lokalizację danych](docs/CZESIEK_INSTALLATION.md), zanim zmienisz komputer.

Przy korzystaniu z chmury dostawca modelu otrzymuje treść potrzebną do wykonania zadania. W trybie Live dostawca głosu przetwarza dźwięk. Udostępnienie ekranu może przekazać obraz do modelu wizyjnego. Podłączaj tylko potrzebne usługi. Sprawdzaj odbiorców i treść przed wysłaniem wiadomości.

Klucze API dostawców są szyfrowane z użyciem systemowego magazynu kluczy. Po migracji na inny komputer może być konieczne ich ponowne wpisanie. Starsze kopie profilu mogą zawierać jawne dane. [Zgłaszanie problemów z bezpieczeństwem](SECURITY.md).

## Rozwiązywanie problemów

Zacznij od **Ustawienia → Czy wszystko działa?**.

| Problem | Co sprawdzić |
| --- | --- |
| Czat nie odpowiada | Stan silnika, aktywny profil, poprawność logowania lub klucza, dostęp do modelu i saldo. |
| Brakuje modelu | W **Opcjach rozmowy** otwórz **Model zadań → Odśwież listę**. Wybierz **Wszystkie modele** i wpisz nazwę. |
| Tekst działa, głos milczy | Sprawdź klucz właściwego dostawcy Live, mikrofon, wyjście audio i wyciszenie. Rozpocznij nową rozmowę. |
| Usługa jest skonfigurowana, ale nie odpowiada | Uruchom test połączenia. Sprawdź przyznane zakresy, limity i ważność logowania. |
| Brak wyniku od subagenta | Upewnij się, że szkic został wysłany. Sprawdź dostępność delegowania oraz status i błędy w sesji. Pierwszy start osobnego Hermesa może potrwać dłużej. |

[Zgłoś błąd](https://github.com/aievolutionpl/AGENT_CZESIEK/issues) z wersją aplikacji, systemem i krokami odtworzenia. Usuń z opisu i zrzutów klucze, kody oraz prywatne dane.

## Dla deweloperów

<details>
<summary><strong>Uruchomienie ze źródeł, testy i instalatory</strong></summary>

Przygotuj Git, uv, Python 3.11 oraz Node.js 22.22+, 24.11+ lub 26 zgodnie z [manifestem desktopowym](apps/desktop/package.json). W katalogu głównym instaluj zależności z plików blokady.

```bash
git clone https://github.com/aievolutionpl/AGENT_CZESIEK.git
cd AGENT_CZESIEK
uv sync --locked --python 3.11 --extra all --extra dev
npm ci
npm run dev --workspace apps/desktop
```

Na Windows do osobnej instalacji silnika Hermes z PowerShell służy [scripts/install.ps1](scripts/install.ps1). Jeśli korzystasz z pełnego instalatora Cześka, pomiń ten skrypt.

Wybrane kontrole z katalogu głównego. Do testów Pythona na Windows użyj Git Bash i skryptu projektu.

```bash
npm run typecheck --workspace apps/desktop
npm run test:ui --workspace apps/desktop
npm run build --workspace apps/desktop
scripts/run_tests.sh tests/hermes_cli/test_hermes_worker.py tests/agent/test_browser_modes.py tests/tools/test_delegate.py
```

[Mapa repozytorium](docs/REPO_MAP.md) · [Konfiguracja środowiska](docs/AGENT_SETUP.md) · [Budowanie i kontrola wydań](docs/product/RELEASE_PIPELINE.md) · [Podpisy instalatorów](docs/RELEASE_SIGNING.md)

Zmiany i pull requesty kieruj wyłącznie do `aievolutionpl/AGENT_CZESIEK`, gałąź `main`. Repozytorium Nous Research jest źródłem aktualizacji silnika.

</details>

### Hermes jako osobny subagent Cześka

<details>
<summary><strong>Opcjonalna konfiguracja Hermes Agent 1.0.4 przez ACP</strong></summary>

Standardowa instalacja działa bez tego kroku. Użyj go, jeśli chcesz kierować `delegate_task` do oddzielnego procesu Hermesa. W środowisku Pythona Cześka ustaw `HERMES_HOME` na [katalog wybranego profilu](docs/CZESIEK_INSTALLATION.md). Potrzebne są Git i uv.

```bash
python -m hermes_cli.hermes_worker install
python -m hermes_cli.hermes_worker setup
python -m hermes_cli.hermes_worker enable
python -m hermes_cli.hermes_worker status
```

Instalator sprawdza identyfikator przypiętego commita i tworzy środowisko Python 3.14 w `$HERMES_HOME/hermes-v1.0.4`. Skonfiguruj dostawcę modelu subagenta w `setup`. Ustawienia i historia tego procesu trafiają do `$HERMES_HOME/hermes-worker-home`. Oddzielny profil nie izoluje systemu plików. Treść zadania i przekazany kontekst mogą trafić do dostawcy subagenta.

`enable` ustawia `delegation.provider` na `hermes-acp` i chroni istniejącą konfigurację innego dostawcy przed nadpisaniem. Otwórz nową rozmowę, zleć zadanie i sprawdź wynik delegowania w sesji.

- `python -m hermes_cli.hermes_worker check-update` porównuje przypięte wydanie z najnowszym stabilnym wydaniem na GitHubie. Aktualizacja wymaga zmiany tagu i SHA w [module integracji](hermes_cli/hermes_worker.py) oraz ponownego testu.
- `python -m hermes_cli.hermes_worker disable` przywraca dziedziczenie dostawcy i zachowuje dane subagenta.

</details>

## Licencje i kontakt

Kod silnika [Hermes Agent](https://github.com/NousResearch/hermes-agent) autorstwa Nous Research jest dostępny na [licencji MIT](LICENSE). Pozostałe komponenty zachowują własne licencje.

Logo, nazwa i autorskie materiały **Agent Czesiek** podlegają [osobnym warunkom AI Evolution Polska](CZESIEK-ASSETS-LICENSE.md). Możesz z nich korzystać prywatnie, edukacyjnie i niekomercyjnie zgodnie z tymi warunkami. Użycie tych materiałów w firmie, płatnych wdrożeniach, SaaS lub produktach dla klientów wymaga osobnej zgody albo licencji komercyjnej. Warunki marki nie ograniczają praw wynikających z licencji kodu.

[AI Evolution Polska](https://aievolutionpolska.pl) · [kontakt@aievolutionpolska.pl](mailto:kontakt@aievolutionpolska.pl) · [Wszystkie wydania](https://github.com/aievolutionpl/AGENT_CZESIEK/releases)
