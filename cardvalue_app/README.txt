CARDVALUE 1.1 — instrukcja uruchomienia dla wszystkich użytkowników

CO OTRZYMUJESZ
- Stronę CardValue z OCR zdjęcia i listą prawdziwych ofert eBay.
- Serwer, który bezpiecznie trzyma klucze eBay i pobiera wyniki na żądanie.
- Domyślny rynek eBay Polska (EBAY_PL).
- Brak lokalnej bazy cen: aplikacja nie przechowuje wyników wyszukiwania. Każde wyszukanie pyta eBay ponownie. Token logowania eBay jest buforowany, ale nie ceny.

WAŻNE O CENACH
- To aktualne ceny aktywnych ofert widoczne w chwili wyszukiwania, a nie historyczne ceny sprzedaży.
- Cena i dostępność mogą zmienić się po chwili, gdy sprzedawca zmieni lub zakończy ofertę.
- eBay Browse API zwraca oferty dostępne dla wybranego rynku i uprawnień aplikacji. Nie obiecuje, że znajdzie każdą kartę.
- OCR oraz dopasowanie nazwy/numeru są pomocnicze. Sprawdź zdjęcie, numer, serię, język, wariant i stan.
- Naruto Mythos może mieć mało ofert na eBay. Brak wyników nie oznacza braku wartości rynkowej.

CZĘŚĆ A — KONFIGURACJA JEDNORAZOWA PRZEZ ADMINISTRATORA

1. Załóż konto eBay Developers:
   https://developer.ebay.com/
2. Otwórz klucze aplikacji:
   https://developer.ebay.com/my/keys
3. Skopiuj Production App ID (Client ID) oraz Cert ID (Client Secret).
   Nie wysyłaj nikomu Cert ID i nie wpisuj go do pliku HTML.
4. Załóż konto GitHub:
   https://github.com/
5. Utwórz nowe repozytorium (np. cardvalue). Wgraj do niego ZAWARTOŚĆ folderu cardvalue_app, a nie sam folder ZIP. Nie wgrywaj pliku .env ani żadnych sekretów.
6. Załóż konto na Render:
   https://render.com/
7. W Render wybierz New > Web Service i połącz repozytorium GitHub z projektem CardValue.
8. Ustaw:
   - Build Command: npm install
   - Start Command: npm start
   - Plan: Free na testy (możesz później wybrać płatny, stabilniejszy plan)
9. W zakładce Environment dodaj zmienne:
   EBAY_CLIENT_ID = Twój Production App ID
   EBAY_CLIENT_SECRET = Twój Cert ID
   EBAY_MARKETPLACE_ID = EBAY_PL
10. Zapisz zmienne i wykonaj deploy. Poczekaj na status Live.
11. Otwórz adres usługi Render, np. https://cardvalue.onrender.com.
    Sprawdź, czy strona się ładuje. Adres /api/health powinien zwrócić JSON z ok:true.

CZĘŚĆ B — JAK UDOSTĘPNIĆ CARDVALUE INNYM

NAJPROŚCIEJ:
- Wyślij wszystkim adres strony Render, np. https://cardvalue.onrender.com.
- Każdy może korzystać z niej w przeglądarce. Nie potrzebuje Node.js, kluczy eBay, instalacji ani uprawnień administratora.

JEŚLI KONIECZNIE CHCESZ ROZDAWAĆ SAM PLIK HTML:
1. Po wdrożeniu skopiuj swój publiczny adres Render.
2. Otwórz index.html w edytorze tekstu.
3. Na początku skryptu znajdź: const API_BASE_URL = '';
4. Wstaw adres serwera, np. const API_BASE_URL = 'https://cardvalue.onrender.com';
5. Zapisz plik jako cardvalue.html i rozdaj użytkownikom.
   Plik HTML będzie wtedy łączył się z Twoim serwerem. Serwer musi pozostać aktywny.

AKTUALIZACJE I OGRANICZENIA
- Po zmianie kodu w GitHub Render automatycznie wdroży nową wersję (jeśli włączone jest auto-deploy).
- Darmowy serwer może usypiać się po okresie bezczynności; pierwsze uruchomienie po przerwie może trwać dłużej. Przy większej liczbie użytkowników rozważ płatny plan.
- Ograniczenie 25 wyszukiwań na minutę z jednego adresu IP chroni przed przypadkowym przeciążeniem. Jest to proste ograniczenie, nie pełny system antynadużyciowy.
- Dostęp do eBay API i limity zależą od konta, kluczy oraz zasad eBay. Nie ma gwarancji nieograniczonej liczby zapytań.
- W tej wersji źródłem cen jest eBay Polska. Allegro nie jest podłączone.
- Nie podawaj kluczy eBay osobom korzystającym ze strony.

LINKI POMOCNICZE
Render Node/Express: https://render.com/docs/deploy-node-express-app
Render zmienne środowiskowe: https://render.com/docs/configure-environment-variables
Dokumentacja eBay Browse API: https://developer.ebay.com/api-docs/buy/browse/overview.html
