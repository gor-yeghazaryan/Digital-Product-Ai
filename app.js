const SUPABASE_URL = 'https://jntdpkbvazsvkhmzhwai.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpudGRwa2J2YXpzdmtobXpod2FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2MjAzOTksImV4cCI6MjExMzE5NjM5OX0.gFehvwr8vPh1y4l97eEkpMeAmMFtNyoDyx2Ac14P7OQ';

const STORAGE_THEME_KEY = 'ai360_theme';
const IS_PAYMENT_PAGE = document.body?.dataset?.page === 'payment' || Boolean(document.getElementById('actionButtonsRow'));

function applySavedThemeToDocument() {
    let savedTheme = 'light';
    try {
        savedTheme = localStorage.getItem(STORAGE_THEME_KEY) || 'light';
    } catch (_) {}
    const isDark = savedTheme === 'dark';
    document.documentElement.classList.toggle('dark-theme', isDark);
    return isDark ? 'dark' : 'light';
}

applySavedThemeToDocument();

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: !IS_PAYMENT_PAGE
    }
});

/* ============================================================================
   PAYMENT PAGE LOGIC (payment.html)
   ============================================================================ */
function initPaymentPage() {
    const SUPPORT_EMAIL = 'support@ai360-guide.am';
    const FIVE_MINUTES_MS = 5 * 60 * 1000;
    const STATUS_LABEL = 'Սպասվում է Հաստատմանը';
    const DESTINATIONS = {
        'Փոխանցում': 'ԱՆՈՒՆ ԱԶԳԱՆՈՒՆ • 0000 0000 0000 0000',
        'Բանկային քարտ': 'ԱՆՈՒՆ ԱԶԳԱՆՈՒՆ • 0000 0000 0000 0000',
        'Idram / Telcell': 'ID / ՀԵՌԱԽՈՍԱՀԱՄԱՐԸ'
    };

    const q = new URLSearchParams(location.search);
    let email = (q.get('email') || '—').trim().toLowerCase();
    let userId = null;
    const amount = q.get('amount') || '12,900 ֏';
    const method = q.get('method') || 'Փոխանցում';
    const dest = DESTINATIONS[method] || DESTINATIONS['Փոխանցում'];
    const subject = 'AI 360° վճարման հաստատում';

    const statusEl = document.getElementById('copyStatus');
    const pStatus = document.getElementById('pStatus');
    const pEmail = document.getElementById('pEmail');
    const pNote = document.getElementById('pNote');
    const topBadge = document.getElementById('topBadge');
    const introText = document.getElementById('pageIntroText');
    const transferSection = document.getElementById('transferDetailsSection');
    const actionsRow = document.getElementById('actionButtonsRow');
    const backBtn = document.getElementById('backToGuideBtn');
    const copyDestBtn = document.getElementById('copyDestBtn');
    const sendGmailBtn = document.getElementById('sendGmailBtn');
    const copyTextBtn = document.getElementById('copyTextBtn');

    document.getElementById('pMethod').textContent = method;
    document.getElementById('pDest').textContent = dest;
    document.getElementById('pAmount').textContent = amount;

    function renderEmailAndNote(currentEmail) {
        const safeEmail = (currentEmail || '—').trim().toLowerCase();
        const note = `AI360 — ${safeEmail}`;
        pEmail.textContent = safeEmail;
        pNote.textContent = note;
        return note;
    }

    let note = renderEmailAndNote(email);
    let baseKey = `${encodeURIComponent(email)}_${encodeURIComponent(note)}`;
    let deadlineKey = `ai360_confirm_deadline_${baseKey}`;
    let awaitingSendKey = `ai360_awaiting_gmail_send_${baseKey}`;

    function getConfirmationBody() {
        return [
            `Հաշիվ: ${email}`,
            `Գումար: ${amount}`,
            `Եղանակ: ${method}`,
            `Մեկնաբանություն: ${note}`,
            `Կարգավիճակ: ${STATUS_LABEL}`
        ].join('\n');
    }

    function getGmailUrl() {
        return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(getConfirmationBody())}`;
    }

    let timerInterval = null;
    let pollTimer = null;
    let isApproved = false;

    function formatRemaining(ms) {
        const totalSec = Math.max(0, Math.ceil(ms / 1000));
        const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
        const secs = String(totalSec % 60).padStart(2, '0');
        return `${mins}:${secs}`;
    }

    function startCountdownFrom(deadline) {
        if (isApproved) return;
        if (timerInterval) clearInterval(timerInterval);
        const tick = () => {
            if (isApproved) {
                clearInterval(timerInterval);
                timerInterval = null;
                return;
            }
            const remaining = deadline - Date.now();
            if (remaining <= 0) {
                clearInterval(timerInterval);
                timerInterval = null;
                pStatus.textContent = STATUS_LABEL;
                statusEl.className = 'text-xs text-amber-800 font-medium min-h-[1.25rem]';
                statusEl.textContent = '5 րոպեն ավարտվեց։ Եթե վճարումը դեռ չի հաստատվել, սպասիր քարտին մուտքի ստուգմանը։';
                return;
            }
            pStatus.textContent = `${STATUS_LABEL} • ${formatRemaining(remaining)}`;
        };
        tick();
        timerInterval = setInterval(tick, 1000);
    }

    function setApprovedUI(recordAmount) {
        isApproved = true;
        if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
        try {
            sessionStorage.removeItem(deadlineKey);
            sessionStorage.removeItem(awaitingSendKey);
        } catch (_) {}

        if (recordAmount) document.getElementById('pAmount').textContent = recordAmount;

        pStatus.textContent = 'Արդեն գնված է (paid)';
        pStatus.className = 'font-semibold text-emerald-700 text-right';

        topBadge.textContent = 'Արդեն գնված է • Հաստատված';
        topBadge.className = 'inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200 mb-2';

        introText.textContent = 'Այս հաշվով AI 360° փաթեթն արդեն գնված և հաստատված է։ Կրկնակի վճարում կամ հաստատում ուղարկելու կարիք չկա։';

        transferSection?.classList.add('hidden');
        [copyDestBtn, sendGmailBtn, copyTextBtn].forEach((btn) => {
            if (!btn) return;
            btn.disabled = true;
            btn.setAttribute('aria-disabled', 'true');
            btn.classList.add('hidden');
        });

        actionsRow.className = 'grid grid-cols-1 gap-3';
        backBtn.href = './index.html#/modules';
        backBtn.textContent = 'Վերադառնալ ուղեցույցին ✓';
        backBtn.className = 'text-center px-4 py-3 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors';

        statusEl.className = 'text-xs text-emerald-700 font-semibold min-h-[1.25rem]';
        statusEl.textContent = 'Փաթեթն արդեն գնված է։ Բոլոր 16 մոդուլները բաց են։';
    }

    function beginSentTimerIfNeeded() {
        if (isApproved) return;
        try {
            if (sessionStorage.getItem(awaitingSendKey) !== '1') return;
            sessionStorage.removeItem(awaitingSendKey);
            const existing = Number(sessionStorage.getItem(deadlineKey) || '0');
            const deadline = existing > Date.now() ? existing : Date.now() + FIVE_MINUTES_MS;
            sessionStorage.setItem(deadlineKey, String(deadline));
            startCountdownFrom(deadline);
            statusEl.className = 'text-xs text-amber-800 font-medium min-h-[1.25rem]';
            statusEl.textContent = 'Հաստատումը համարվեց ուղարկված՝ սկսվեց 5 րոպեանոց հետհաշվարկը։';
        } catch (_) {}
    }

    async function pollPurchaseStatus() {
        if (isApproved) return;
        if (!userId && (!email || email === '—')) return;

        let query = sb.from('purchases').select('status, amount').eq('status', 'paid').order('created_at', { ascending: false }).limit(1);
        query = userId ? query.eq('user_id', userId) : query.eq('email', email);

        const { data, error } = await query;
        if (error) return;
        if (data?.[0]?.status === 'paid') {
            setApprovedUI(data[0].amount);
        } else if (!timerInterval) {
            pStatus.textContent = STATUS_LABEL;
        }
    }

    async function initSessionAndCheckPaid() {
        try {
            const { data } = await sb.auth.getSession();
            const sessionUser = data?.session?.user || null;
            if (sessionUser?.id) userId = sessionUser.id;
            if (sessionUser?.email) {
                email = sessionUser.email.trim().toLowerCase();
                note = renderEmailAndNote(email);
                baseKey = `${encodeURIComponent(email)}_${encodeURIComponent(note)}`;
                deadlineKey = `ai360_confirm_deadline_${baseKey}`;
                awaitingSendKey = `ai360_awaiting_gmail_send_${baseKey}`;
            }
        } catch (_) {}
        await pollPurchaseStatus();
    }

    pStatus.textContent = STATUS_LABEL;
    try {
        const existingDeadline = Number(sessionStorage.getItem(deadlineKey) || '0');
        if (existingDeadline > Date.now()) startCountdownFrom(existingDeadline);
    } catch (_) {}

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            applySavedThemeToDocument();
            beginSentTimerIfNeeded();
            pollPurchaseStatus();
        }
    });
    window.addEventListener('focus', () => {
        applySavedThemeToDocument();
        beginSentTimerIfNeeded();
        pollPurchaseStatus();
    });
    window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_THEME_KEY) applySavedThemeToDocument();
    });

    copyDestBtn?.addEventListener('click', async () => {
        if (isApproved) return;
        try {
            await navigator.clipboard.writeText(`${dest} | ${note}`);
            statusEl.className = 'text-xs text-emerald-700 font-medium min-h-[1.25rem]';
            statusEl.textContent = 'Փոխանցման տվյալներն ու մեկնաբանությունը պատճենվեցին։';
        } catch (_) {
            statusEl.className = 'text-xs text-amber-700 font-medium min-h-[1.25rem]';
            statusEl.textContent = 'Չհաջողվեց ավտոմատ պատճենել՝ պատճենիր ձեռքով։';
        }
    });

    sendGmailBtn?.addEventListener('click', async () => {
        if (isApproved) return;
        const body = getConfirmationBody();
        try {
            await navigator.clipboard.writeText(body);
            sessionStorage.setItem(awaitingSendKey, '1');
        } catch (_) {}
        window.open(getGmailUrl(), '_blank', 'noopener');
        pStatus.textContent = STATUS_LABEL;
        statusEl.className = 'text-xs text-amber-800 font-medium min-h-[1.25rem]';
        statusEl.textContent = 'Gmail-ը բացվեց։ Նամակը ուղարկելուց հետո վերադարձիր այս էջ։';
    });

    copyTextBtn?.addEventListener('click', async () => {
        if (isApproved) return;
        try {
            await navigator.clipboard.writeText(getConfirmationBody());
            const deadline = Date.now() + FIVE_MINUTES_MS;
            sessionStorage.setItem(deadlineKey, String(deadline));
            startCountdownFrom(deadline);
            statusEl.className = 'text-xs text-emerald-700 font-medium min-h-[1.25rem]';
            statusEl.textContent = 'Տեքստը պատճենվեց, և 5 րոպեանոց հետհաշվարկը սկսվեց։';
        } catch (_) {
            statusEl.className = 'text-xs text-amber-700 font-medium min-h-[1.25rem]';
            statusEl.textContent = 'Չհաջողվեց պատճենել՝ սեղմիր «Ուղարկել Gmail-ով»։';
        }
    });

    initSessionAndCheckPaid();
    pollTimer = setInterval(pollPurchaseStatus, 5000);
}

/* ============================================================================
   GUIDE APP LOGIC (index.html)
   ============================================================================ */
if (IS_PAYMENT_PAGE) {
    initPaymentPage();
} else {
    const MODULE_CATEGORIES = ['Բոլորը', 'Հիմունքներ', 'Բիզնես և Վաճառք', 'Կոնտենտ և Դիզայն', 'Տեխնիկական և Տվյալներ', 'Աշխատանք և Առօրյա'];
    const DIRECTIONS = [
        { id: 1, preview: true, title: 'Հիմունքներ և անվտանգություն', category: 'Հիմունքներ', shortDesc: 'Ինչ է AI-ը, սահմանափակումները և տվյալների պաշտպանությունը։', description: 'Անվտանգության և հալյուցինացիաների հիմունքներ։', useCase: 'Թիմային կանոնների սահմանում։', toolsLogic: 'ChatGPT / Claude / Gemini։', prompt: 'Բացատրիր [ոլորտի անունը] ոլորտում AI-ի անվտանգ կիրառումը՝ նշելով տվյալների պաշտպանության կանոնները։', checklist: ['Հանե՞լ ես անձնական տվյալները։', 'Ստուգվա՞ծ են փաստերը։'] },
        { id: 2, preview: true, title: 'Prompt Engineering-ի հիմքեր', category: 'Հիմունքներ', shortDesc: 'Դեր, համատեքստ, սահմանափակումներ և ֆորմատ։', description: 'Ճիշտ հարցադրում կազմելու արվեստը։', useCase: 'Ընդհանուր պատասխանների բարելավում։', toolsLogic: 'Ցանկացած LLM։', prompt: 'Բարելավիր հետևյալ prompt-ը՝ «[սևագիր prompt]»՝ ավելացնելով դեր, համատեքստ և կառուցվածքային ելք։', checklist: ['Նշվա՞ծ է լսարանը։', 'Կա՞ կոնկրետ ֆորմատ։'] },
        { id: 3, preview: false, title: 'Մարքեթինգ և SMM', category: 'Բիզնես և Վաճառք', shortDesc: 'Կոնտենտ պլաններ, hook-եր և արշավների կառուցվածք։', description: 'Սոցցանցերի ռազմավարություն և վաճառող տեքստեր։', useCase: 'Instagram / TikTok / LinkedIn արշավներ։', toolsLogic: 'ChatGPT + Canva Magic Studio։', prompt: 'Կազմիր 14-օրյա SMM կոնտենտ պլան [բրենդի անունը] բրենդի համար՝ [թիրախային լսարան] լսարանի համար։', checklist: ['Կա՞ հստակ CTA։', 'Համապատասխանո՞ւմ է բրենդի tone-ին։'] },
        { id: 4, preview: false, title: 'Վաճառք և CRM', category: 'Բիզնես և Վաճառք', shortDesc: 'Առաջարկներ, առարկությունների մշակում և follow-up։', description: 'Վաճառքի սցենարների արագացում։', useCase: 'B2B և B2C նամակագրություն։', toolsLogic: 'Claude / ChatGPT։', prompt: 'Գրիր կարճ follow-up նամակ [հաճախորդի անունը] հաճախորդին՝ [առաջարկվող ծառայություն] առաջարկի շուրջ։', checklist: ['Ներառվա՞ծ է հաջորդ քայլը։'] },
        { id: 5, preview: false, title: 'E-commerce և Shopify', category: 'Բիզնես և Վաճառք', shortDesc: 'Ապրանքի նկարագրություններ, SEO և փաթեթավորման տեքստեր։', description: 'Օնլայն խանութի կոնվերսիայի բարձրացում։', useCase: 'Քարտերի օպտիմալացում։', toolsLogic: 'ChatGPT + Midjourney։', prompt: 'Գրիր վաճառող ապրանքի նկարագրություն [ապրանքի անունը] համար՝ 3 առավելությամբ և FAQ-ով։', checklist: ['Հստա՞կ են չափսերն ու նյութը։'] },
        { id: 6, preview: false, title: 'Պատկերի գեներացիա', category: 'Կոնտենտ և Դիզայն', shortDesc: 'Studio լուսանկարներ, վիզուալ հայեցակարգեր և ոճեր։', description: 'Տեսողական նյութերի արագ ստեղծում։', useCase: 'Բաներներ և moodboard-եր։', toolsLogic: 'Midjourney / Gemini։', prompt: 'Ստեղծիր մինիմալիստական studio լուսանկար [ապրանքի անունը] համար՝ [լուսավորության ոճ] լուսավորությամբ։', checklist: ['Չկա՞ն աղավաղված տեքստեր։'] },
        { id: 7, preview: false, title: 'Տեսանյութ և Reels', category: 'Կոնտենտ և Դիզայն', shortDesc: 'Սցենարներ, ենթագրեր և կարճ հոլովակների մոնտաժ։', description: 'Կարճ ֆորմատի վիդեո արտադրություն։', useCase: 'Reels / Shorts / TikTok։', toolsLogic: 'CapCut AI + Runway։', prompt: 'Գրիր 30 վայրկյանանոց Reels-ի սցենար [թեմայի անունը] թեմայով՝ առաջին 3 վայրկյանի hook-ով։', checklist: ['Կա՞ տեսողական փոփոխություն։'] },
        { id: 8, preview: false, title: 'Ձայն և Ավատարներ', category: 'Կոնտենտ և Դիզայն', shortDesc: 'Voiceover, սցենարների հնչյունավորում և թվային հաղորդավարներ։', description: 'Աուդիո և ավատարային ներկայացումներ։', useCase: 'Ուսուցողական հոլովակներ։', toolsLogic: 'ElevenLabs։', prompt: 'Պատրաստիր բնական հայերեն voiceover տեքստ [թեմայի անունը] մասին՝ դադարների նշումով։', checklist: ['Արտասանությունը բնական է՞։'] },
        { id: 9, preview: false, title: 'Կոդ և Vibe Coding', category: 'Տեխնիկական և Տվյալներ', shortDesc: 'Landing էջեր, բաղադրիչներ և արագ debug։', description: 'Ծրագրային նախատիպերի ստեղծում։', useCase: 'MVP և վեբ գործիքներ։', toolsLogic: 'Cursor / Claude։', prompt: 'Գրիր մաքուր և մեկնաբանված կոդ [ֆունկցիայի նպատակը] խնդրի լուծման համար։', checklist: ['Կա՞ error handling։'] },
        { id: 10, preview: false, title: 'Տվյալների վերլուծություն', category: 'Տեխնիկական և Տվյալներ', shortDesc: 'Աղյուսակներ, KPI ամփոփումներ և միտումներ։', description: 'Թվային տվյալներից գործնական եզրակացություններ։', useCase: 'Շաբաթական հաշվետվություններ։', toolsLogic: 'ChatGPT / NotebookLM։', prompt: 'Վերլուծիր [տվյալների աղբյուրը] տվյալները և առանձնացրու 3 հիմնական անկում կամ աճ։', checklist: ['Ստուգվա՞ծ են բանաձևերը։'] },
        { id: 11, preview: false, title: 'Ավտոմատացում և Agents', category: 'Տեխնիկական և Տվյալներ', shortDesc: 'Trigger → Action հոսքեր և ծանուցումներ։', description: 'Կրկնվող պրոցեսների ավտոմատացում։', useCase: 'Հայտերի և նամակների մշակում։', toolsLogic: 'Zapier / Make։', prompt: 'Նախագծիր ավտոմատացման workflow՝ [սկզբնական trigger] իրադարձությունից մինչև [վերջնական action]։', checklist: ['Կա՞ fallback սխալի դեպքում։'] },
        { id: 12, preview: false, title: 'Հետազոտություն և RAG', category: 'Տեխնիկական և Տվյալներ', shortDesc: 'Փաստաթղթերի ամփոփում և աղբյուրների համեմատություն։', description: 'Արագ ուսումնասիրություն մեծ նյութերից։', useCase: 'Շուկայի և մրցակիցների վերլուծություն։', toolsLogic: 'Perplexity / NotebookLM։', prompt: 'Ամփոփիր [փաստաթղթի թեման] նյութը՝ առանձնացնելով փաստերը և չհաստատված պնդումները։', checklist: ['Նշվա՞ծ են աղբյուրները։'] },
        { id: 13, preview: false, title: 'Նամակագրություն և PR', category: 'Աշխատանք և Առօրյա', shortDesc: 'Պաշտոնական նամակներ, մամլո հաղորդագրություններ։', description: 'Հաղորդակցության ստանդարտացում։', useCase: 'Գործընկերային նամակներ։', toolsLogic: 'Claude / ChatGPT։', prompt: 'Գրիր քաղաքավարի և հստակ նամակ [հասցեատերը] հասցեատիրոջը՝ [հիմնական նպատակը] նպատակով։', checklist: ['Պահպանվա՞ծ է ճշգրիտ տոնը։'] },
        { id: 14, preview: false, title: 'Կրթություն և Ուսուցում', category: 'Աշխատանք և Առօրյա', shortDesc: 'Թեմաների պարզ բացատրություն և ինքնաստուգում։', description: 'Անձնական AI դաստիարակ։', useCase: 'Նոր մասնագիտության յուրացում։', toolsLogic: 'NotebookLM / Gemini։', prompt: 'Բացատրիր [թեմայի անունը] թեման պարզ օրինակով և տուր 5 ստուգող հարց։', checklist: ['Կա՞ գործնական վարժություն։'] },
        { id: 15, preview: false, title: 'Ժամանակի կառավարում', category: 'Աշխատանք և Առօրյա', shortDesc: 'Օրվա պլանավորում, առաջնահերթություններ և հանդիպումներ։', description: 'Անձնական արտադրողականության համակարգ։', useCase: 'Շաբաթական sprint-եր։', toolsLogic: 'Notion AI / ChatGPT։', prompt: 'Կազմիր առաջնահերթությունների ցանկ հետևյալ գործերից՝ [գործերի ցանկ]՝ օգտագործելով Eisenhower մատրիցան։', checklist: ['Թողնվա՞ծ է բուֆերային ժամ։'] },
        { id: 16, preview: false, title: 'Արտադրանքի և UX մտածողություն', category: 'Աշխատանք և Առօրյա', shortDesc: 'User stories, onboarding և հաճախորդի ճանապարհ։', description: 'Պրոդուկտային որոշումների արագացում։', useCase: 'Նոր ֆունկցիայի նախագծում։', toolsLogic: 'ChatGPT / Claude։', prompt: 'Գրիր user story-ներ և acceptance criteria [ֆունկցիայի անունը] ֆունկցիայի համար։', checklist: ['Հաշվի առնվա՞ծ են edge case-երը։'] }
    ];
    const BONUS_PROMPTS = [
        { id: 101, title: 'Landing Page-ի վերնագիր և ենթավերնագիր', category: 'Բիզնես և Վաճառք', prompt: 'Առաջարկիր 5 տարբերակ [պրոդուկտի անունը] համար՝ կենտրոնանալով հիմնական օգուտի վրա։' },
        { id: 102, title: 'Հակիրճ ժողովի արձանագրություն', category: 'Աշխատանք և Առօրյա', prompt: 'Առանձնացրու որոշումները, պատասխանատուներին և ժամկետները՝ [ժողովի նշումներ] տեքստից։' },
        { id: 103, title: 'SEO Meta Title և Description', category: 'Բիզնես և Վաճառք', prompt: 'Գրիր հայերեն SEO meta title և description [էջի թեման] էջի համար։' },
        { id: 104, title: 'Bug Report-ի կառուցվածք', category: 'Տեխնիկական և Տվյալներ', prompt: 'Ձևակերպիր bug report՝ [խնդրի նկարագրությունը] համար՝ վերարտադրման քայլերով։' },
        { id: 105, title: 'Առարկության պատասխան (Թանկ է)', category: 'Բիզնես և Վաճառք', prompt: 'Գրիր 3 տարբերակ՝ ինչպես պատասխանել «թանկ է» առարկությանը [ծառայության անունը] դեպքում։' },
        { id: 106, title: 'Սցենարից Carousel տեքստ', category: 'Կոնտենտ և Դիզայն', prompt: 'Վերածիր [հոդվածի թեման] 7 սլայդանոց Instagram carousel-ի։' },
        { id: 107, title: 'JSON ֆորմատով արդյունք', category: 'Տեխնիկական և Տվյալներ', prompt: 'Վերադարձրու տվյալները մաքուր JSON ֆորմատով՝ [դաշտերի ցանկ] դաշտերով։' },
        { id: 108, title: 'Շաբաթվա ամփոփում թիմի համար', category: 'Աշխատանք և Առօրյա', prompt: 'Ամփոփիր շաբաթվա ձեռքբերումները և հաջորդ շաբաթվա ֆոկուսը՝ [թիմի անունը] համար։' }
    ];
    const TOOL_CATEGORIES = ['Բոլորը', 'Տեքստ և Չաթ', 'Վիզուալ և Վիդեո', 'Կոդ և Ավտոմատացում'];
    const AI_TOOLS = [
        { id: 1, preview: true, name: 'ChatGPT', category: 'Տեքստ և Չաթ', tier: 'Freemium', purpose: 'Ունիվերսալ AI օգնական։', bestUse: 'Նամակներ, գաղափարներ և վերլուծություն։' },
        { id: 2, preview: true, name: 'Claude', category: 'Տեքստ և Չաթ', tier: 'Freemium', purpose: 'Երկար տեքստերի և կոդի խորը մշակում։', bestUse: 'Խմբագրում և ճարտարապետություն։' },
        { id: 3, preview: true, name: 'Gemini', category: 'Տեքստ և Չաթ', tier: 'Freemium', purpose: 'Մուլտիմոդալ աշխատանք Google էկոհամակարգում։', bestUse: 'Փաստաթղթեր և արագ հարցումներ։' },
        { id: 4, preview: false, name: 'Midjourney', category: 'Վիզուալ և Վիդեո', tier: 'Paid', purpose: 'Բարձր որակի պատկերների գեներացիա։', bestUse: 'Բրենդային վիզուալներ։' },
        { id: 5, preview: false, name: 'Canva Magic Studio', category: 'Վիզուալ և Վիդեո', tier: 'Freemium', purpose: 'Արագ դիզայն և սոցցանցային ձևանմուշներ։', bestUse: 'SMM փաթեթներ։' },
        { id: 6, preview: false, name: 'Runway', category: 'Վիզուալ և Վիդեո', tier: 'Freemium', purpose: 'AI տեսանյութի ստեղծում և խմբագրում։', bestUse: 'Կարճ տեսարաններ։' },
        { id: 7, preview: false, name: 'CapCut AI', category: 'Վիզուալ և Վիդեո', tier: 'Freemium', purpose: 'Ավտոմատ ենթագրեր և Reels մոնտաժ։', bestUse: 'TikTok / Reels։' },
        { id: 8, preview: false, name: 'ElevenLabs', category: 'Վիզուալ և Վիդեո', tier: 'Freemium', purpose: 'Բնական ձայնային գեներացիա։', bestUse: 'Voiceover։' },
        { id: 9, preview: false, name: 'Cursor', category: 'Կոդ և Ավտոմատացում', tier: 'Freemium', purpose: 'AI կոդային միջավայր։', bestUse: 'Vibe Coding։' },
        { id: 10, preview: false, name: 'Zapier / Make', category: 'Կոդ և Ավտոմատացում', tier: 'Freemium', purpose: 'Հավելվածների ավտոմատացում։', bestUse: 'CRM և ծանուցումներ։' },
        { id: 11, preview: false, name: 'Perplexity', category: 'Տեքստ և Չաթ', tier: 'Freemium', purpose: 'Աղբյուրներով որոնում։', bestUse: 'Շուկայի հետազոտություն։' },
        { id: 12, preview: false, name: 'NotebookLM', category: 'Տեքստ և Չաթ', tier: 'Free', purpose: 'Աշխատանք սեփական աղբյուրների հետ։', bestUse: 'Գիտելիքի բազա։' },
        { id: 13, preview: false, name: 'Notion AI', category: 'Կոդ և Ավտոմատացում', tier: 'Paid', purpose: 'Նշումների և պրոդուկտի փաստաթղթեր։', bestUse: 'Թիմային wiki։' }
    ];
    const GLOSSARY_CATEGORIES = ['Բոլորը', 'Հիմունքներ', 'Չաթ և Prompt-եր', 'Մեդիա և Ավատարներ', 'Գնագոյացում', 'Կոդ և Ավտոմատացում', 'Վեբ և Մարքեթինգ'];
    const AI_GLOSSARY = [
        { id: 1, term: 'AI (Artificial Intelligence)', category: 'Հիմունքներ', definition: 'Արհեստական բանականություն՝ համակարգեր, որոնք կատարում են տեքստի, պատկերի, ձայնի կամ տվյալների մշակման խնդիրներ։', example: 'Առաջարկների սևագրի կազմում կամ աղյուսակի ամփոփում։' },
        { id: 2, term: 'LLM (Large Language Model)', category: 'Հիմունքներ', definition: 'Մեծ լեզվական մոդել, որը սովորել է տեքստային տվյալների վրա և գեներացնում է համատեքստային պատասխաններ։', example: 'GPT, Claude և Gemini ընտանիքների մոդելներ։' },
        { id: 3, term: 'Multimodal AI', category: 'Հիմունքներ', definition: 'Մոդել, որը միաժամանակ հասկանում և մշակում է տեքստ, պատկեր, աուդիո կամ վիդեո։', example: 'Սքրինշոթի վերբեռնում և UI սխալի բացատրություն։' },
        { id: 4, term: 'Hallucination (Հալյուցինացիա)', category: 'Հիմունքներ', definition: 'Իրավիճակ, երբ AI-ը վստահ տոնով ներկայացնում է չհաստատված կամ սխալ փաստ։', example: 'Աղբյուրի կամ թվի ստուգում պաշտոնական տվյալներով։' },
        { id: 5, term: 'Context Window', category: 'Հիմունքներ', definition: 'Տեքստի/տվյալների այն առավելագույն ծավալը, որը մոդելը կարող է հաշվի առնել մեկ զրույցում։', example: 'Երկար փաստաթղթի կամ կոդային ֆայլի վերլուծություն։' },
        { id: 6, term: 'Token', category: 'Հիմունքներ', definition: 'Տեքստի փոքր մասնիկ (բառի մաս կամ բառ), որով մոդելը չափում է մուտքն ու ելքը։', example: 'Հայերեն տեքստերը սովորաբար ավելի շատ token են ծախսում, քան անգլերենը։' },
        { id: 7, term: 'Prompt', category: 'Չաթ և Prompt-եր', definition: 'Հրահանգ, հարց կամ համատեքստ՝ մոդելից ցանկալի արդյունք ստանալու համար։', example: '«Գրիր 3 կարճ hook՝ մինիմալիստական ոսկերչության համար»։' },
        { id: 8, term: 'Prompt Engineering', category: 'Չաթ և Prompt-եր', definition: 'Հրահանգների կառուցվածքավորման մեթոդ՝ դերի, սահմանափակումների և ֆորմատի միջոցով։', example: 'JSON կամ աղյուսակային պատասխանի պահանջ։' },
        { id: 9, term: 'System Prompt', category: 'Չաթ և Prompt-եր', definition: 'Հիմնական վարքագծային կանոններ, որոնք սահմանում են AI-ի ոճը և սահմանները։', example: '«Պատասխանիր միայն հայերեն և մի՛ հորինիր փաստեր»։' },
        { id: 10, term: 'Few-Shot Prompting', category: 'Չաթ և Prompt-եր', definition: 'Prompt-ում 2–5 պատրաստի օրինակների ներառում՝ ցանկալի ոճը ցույց տալու համար։', example: 'Ապրանքի նկարագրության 3 օրինակ՝ նոր քարտի տեքստից առաջ։' },
        { id: 11, term: 'Zero-Shot Prompting', category: 'Չաթ և Prompt-եր', definition: 'Խնդրի ձևակերպում առանց նախնական օրինակների։', example: '«Թարգմանիր այս պարբերությունը բնական հայերենով»։' },
        { id: 12, term: 'Chain-of-Thought', category: 'Չաթ և Prompt-եր', definition: 'Բարդ խնդրի լուծման քայլ առ քայլ տրամաբանական բաժանում։', example: 'Գնագոյացման կամ ֆինանսական սցենարների ստուգում։' },
        { id: 13, term: 'RAG (Retrieval-Augmented Generation)', category: 'Չաթ և Prompt-եր', definition: 'Տեխնիկա, երբ մոդելը պատասխանելուց առաջ որոնում է քո փաստաթղթերում կամ բազայում։', example: 'Ներքին FAQ կամ պայմանագրերի որոնման չաթբոտ։' },
        { id: 14, term: 'Temperature', category: 'Չաթ և Prompt-եր', definition: 'Պարամետր, որը կարգավորում է պատասխանի կրեատիվության և կանխատեսելիության հարաբերակցությունը։', example: 'Ցածր արժեք՝ տվյալների համար; բարձր՝ գաղափարների համար։' },
        { id: 15, term: 'Text-to-Image', category: 'Մեդիա և Ավատարներ', definition: 'Պատկերի գեներացիա տեքստային նկարագրությունից։', example: 'Ստուդիական լուսանկարի նախատիպ։' },
        { id: 16, term: 'Inpainting / Outpainting', category: 'Մեդիա և Ավատարներ', definition: 'Պատկերի նշված հատվածի փոխարինում կամ կադրից դուրս ֆոնի ընդլայնում։', example: 'Ապրանքի ֆոնի մաքրում և նոր միջավայրի ավելացում։' },
        { id: 17, term: 'Text-to-Video', category: 'Մեդիա և Ավատարներ', definition: 'Կարճ տեսանյութի կամ տեսարանի ստեղծում prompt-ից կամ ստատիկ կադրից։', example: 'Reels-ի բացման 3 վայրկյանանոց ֆոն։' },
        { id: 18, term: 'TTS (Text-to-Speech)', category: 'Մեդիա և Ավատարներ', definition: 'Գրավոր տեքստի վերածում սինթետիկ ձայնային խոսքի։', example: 'Ուսուցողական հոլովակի հնչյունավորում։' },
        { id: 19, term: 'Voice Cloning', category: 'Մեդիա և Ավատարներ', definition: 'Ձայնի տեմբրի պահպանում՝ նոր տեքստեր կարդալու համար (թույլտվությամբ)։', example: 'Բրենդային հաղորդավարի ձայնի կայունություն։' },
        { id: 20, term: 'AI Avatar', category: 'Մեդիա և Ավատարներ', definition: 'Թվային կերպար, որը շարժում է շուրթերն ու միմիկան տրված սցենարին համապատասխան։', example: 'Օնլայն դասընթացի ներածական հոլովակ։' },
        { id: 21, term: 'Freemium', category: 'Գնագոյացում', definition: 'Մոդել, երբ հիմնական ֆունկցիաները անվճար են, իսկ ընդլայնված հնարավորությունները՝ վճարովի։', example: 'Օրական սահմանափակ հարցումների պլան։' },
        { id: 22, term: 'Pay-as-you-go', category: 'Գնագոյացում', definition: 'Վճարում միայն փաստացի օգտագործման կամ գործարքի ծավալի դիմաց՝ առանց ֆիքսված ամսավճարի։', example: 'API token-ների կամ գործարքային միջնորդավճարի մոդել։' },
        { id: 23, term: 'Seat-based Pricing', category: 'Գնագոյացում', definition: 'Սակագին՝ հաշվարկված թիմի յուրաքանչյուր ակտիվ անդամի համար։', example: 'Կորպորատիվ workspace-ի ամսական լիցենզիա։' },
        { id: 24, term: 'Rate Limit', category: 'Գնագոյացում', definition: 'Հարցումների կամ token-ների սահմանափակում՝ տվյալ ժամանակահատվածում։', example: 'Րոպեում թույլատրելի հարցումների քանակ։' },
        { id: 25, term: 'API (Application Programming Interface)', category: 'Կոդ և Ավտոմատացում', definition: 'Ծրագրային ինտերֆեյս, որով հավելվածները փոխանակում են տվյալներ և հրամաններ։', example: 'Կայքի ձևի տվյալների փոխանցում բազային։' },
        { id: 26, term: 'Webhook', category: 'Կոդ և Ավտոմատացում', definition: 'Ավտոմատ HTTP ծանուցում, երբ արտաքին համակարգում տեղի է ունենում իրադարձություն։', example: 'Վճարման կարգավիճակի թարմացման ազդանշան։' },
        { id: 27, term: 'AI Agent', category: 'Կոդ և Ավտոմատացում', definition: 'Համակարգ, որը կարող է պլանավորել քայլեր, կանչել գործիքներ և ստուգել արդյունքը։', example: 'Հայտերի դասակարգում և պատասխանի սևագրի պատրաստում։' },
        { id: 28, term: 'Workflow Automation', category: 'Կոդ և Ավտոմատացում', definition: 'Trigger → Action կանոններով կրկնվող գործընթացների միացում։', example: 'Նոր գրառում → ծանուցում → աղյուսակի թարմացում։' },
        { id: 29, term: 'Vibe Coding', category: 'Կոդ և Ավտոմատացում', definition: 'Ինտերակտիվ ծրագրավորման մոտեցում, երբ AI-ի հետ արագ իտերացիաներով կառուցվում է UI/տրամաբանություն։', example: 'Landing էջի և մոդալների արագ նախատիպավորում։' },
        { id: 30, term: 'RLS (Row Level Security)', category: 'Կոդ և Ավտոմատացում', definition: 'Տվյալների բազայի մակարդակի անվտանգության կանոններ՝ յուրաքանչյուր տողի հասանելիության համար։', example: 'Օգտատերը տեսնում է միայն իր purchases գրառումները։' },
        { id: 31, term: 'Landing Page', category: 'Վեբ և Մարքեթինգ', definition: 'Նպատակային էջ, որը կենտրոնացած է մեկ հիմնական առաջարկի և գործողության վրա։', example: 'Թվային ուղեցույցի ներկայացման էջ։' },
        { id: 32, term: 'CTA (Call to Action)', category: 'Վեբ և Մարքեթինգ', definition: 'Կոչ կամ կոճակ, որը հստակ ուղղորդում է օգտատիրոջ հաջորդ քայլը։', example: '«Գրանցել հայտը» կամ «Ուղարկել Gmail-ով»։' },
        { id: 33, term: 'Conversion Rate', category: 'Վեբ և Մարքեթինգ', definition: 'Այցելուների այն մասնաբաժինը, որը կատարում է նպատակային գործողություն։', example: 'Checkout բացողներից հայտ գրանցողների տոկոսը։' },
        { id: 34, term: 'SEO (Search Engine Optimization)', category: 'Վեբ և Մարքեթինգ', definition: 'Էջի կառուցվածքի և բովանդակության օպտիմալացում՝ որոնողական համակարգերում տեսանելիության համար։', example: 'Հստակ վերնագրեր, meta նկարագրություն և արագ բեռնում։' },
        { id: 35, term: 'A/B Testing', category: 'Վեբ և Մարքեթինգ', definition: 'Երկու տարբերակի համեմատական փորձարկում՝ պարզելու համար, թե որն է ավելի լավ աշխատում։', example: 'Երկու տարբեր վերնագրերի փորձարկում։' },
        { id: 36, term: 'Onboarding', category: 'Վեբ և Մարքեթինգ', definition: 'Նոր օգտատիրոջ առաջին քայլերի ուղղորդում՝ արժեքն արագ ստանալու համար։', example: 'Մուտք → հայտի գրանցում → փոխանցման հրահանգ։' }
    ];
    const FAQ_CATEGORIES = ['Բոլորը', 'Հիմունքներ', 'Անվտանգություն և որակ', 'Գործնական կիրառում', 'Փաթեթ և վճարում'];
    const AI_FAQ = [
        { id: 1, category: 'Հիմունքներ', question: 'Պարտադի՞ր է ունենալ ծրագրավորման փորձ՝ AI 360°-ից օգտվելու համար։', answer: 'Ոչ։ Մոդուլների մեծ մասը նախատեսված է առօրյա աշխատանքի, մարքեթինգի, վաճառքի և կոնտենտի համար, իսկ տեխնիկական prompt-երը կարելի է հարմարեցնել քայլ առ քայլ։' },
        { id: 2, category: 'Հիմունքներ', question: 'Ինչո՞վ են տարբերվում մոդուլների prompt-երը բառարանից և FAQ-ից։', answer: 'Բառարանն ու FAQ-ն անվճար են և բացատրում են հասկացությունները, իսկ 16 մոդուլներն ու 24 prompt-երը ներառում են կիրառական ձևանմուշներ՝ փոփոխականներով և QA ստուգաթերթերով։' },
        { id: 3, category: 'Անվտանգություն և որակ', question: 'Ինչպե՞ս խուսափել AI-ի սխալներից կամ հալյուցինացիաներից։', answer: 'Միշտ տվեք հստակ համատեքստ, սահմանափակեք ենթադրությունները և ստուգեք թվերը, անունները, գներն ու իրավական ձևակերպումները սկզբնաղբյուրում։' },
        { id: 4, category: 'Անվտանգություն և որակ', question: 'Կարելի՞ է AI-ին փոխանցել անձնական, բանկային կամ գաղտնի տվյալներ։', answer: 'Ոչ։ Նախքան prompt ուղարկելը հեռացրեք քարտի տվյալները, գաղտնաբառերը, անձնական փաստաթղթերը և հաճախորդների զգայուն տվյալները։' },
        { id: 5, category: 'Անվտանգություն և որակ', question: 'Արդյո՞ք AI-ով ստեղծված տեքստերն ու պատկերները պետք է խմբագրել։', answer: 'Այո՛։ Հատկապես հայերենում խմբագրումը պարտադիր է՝ բրենդի տոնը, տերմինաբանությունը և իրավական ճշգրտությունը պահպանելու համար։' },
        { id: 6, category: 'Գործնական կիրառում', question: 'Ո՞ր գործիքից սկսել, եթե նոր եմ անցնում AI-ին։', answer: 'Սկսեք մեկ հիմնական չաթից (ChatGPT, Claude կամ Gemini)՝ ձեր ամենահաճախ կրկնվող առաջադրանքի համար, և միայն դրանից հետո ավելացրեք վիզուալ կամ ավտոմատացման գործիքներ։' },
        { id: 7, category: 'Գործնական կիրառում', question: 'Կարո՞ղ եմ օգտագործել prompt-երը հաճախորդների նախագծերի վրա։', answer: 'Այո՛, եթե պահպանում եք տվյալների գաղտնիության կանոնները և հարմարեցնում արդյունքը տվյալ բրենդի պահանջներին։' },
        { id: 8, category: 'Գործնական կիրառում', question: 'Ինչպե՞ս են աշխատում prompt-ի փոփոխականները ([...])։', answer: 'Մոդուլի պատուհանում լրացրեք քառակուսի փակագծերում նշված դաշտերը, և տեքստը կթարմացվի ավտոմատ՝ պատրաստ պատճենման համար։' },
        { id: 9, category: 'Փաթեթ և վճարում', question: 'Ե՞րբ է բացվում փաթեթը հայտի գրանցումից հետո։', answer: 'Հայտը սկզբում գրանցվում է pending կարգավիճակով, իսկ ամբողջական հասանելիությունը բացվում է միայն գումարի մուտքը ստուգելուց և Supabase-ի purchases աղյուսակում status = paid դառնալուց հետո։' },
        { id: 10, category: 'Փաթեթ և վճարում', question: 'Ինչո՞ւ է «Սիրելիներ» ֆիլտրը պահվում բրաուզերում։', answer: 'Ընտրված prompt-երի ցանկը պահվում է տեղային պահոցում (localStorage), որպեսզի արագ վերադառնաք ձեր նախընտրած ձևանմուշներին։' },
        { id: 11, category: 'Փաթեթ և վճարում', question: 'Ի՞նչ անել, եթե մուտք եմ գործել Google-ով, բայց մոդուլները դեռ փակ են։', answer: 'Ստուգեք «Իմ հաշիվը և գնումները» բաժնում՝ արդյոք կա հաստատված (paid) գրառում նույն էլ․ հասցեով, և համոզվեք, որ Demo կողպումը միացված չէ։' },
        { id: 12, category: 'Փաթեթ և վճարում', question: 'Կա՞ն արդյոք ամսական պարտադիր վճարներ։', answer: 'Ոչ․ փաթեթը նախատեսված է միանվագ ձեռքբերման տրամաբանությամբ, իսկ բառարանն ու FAQ բաժինը մնում են անվճար։' }
    ];
    const LEGAL_DOCS = {
        terms: { badge: 'Օգտագործման պայմաններ', title: 'Օգտագործման պայմաններ', subtitle: 'AI 360° թվային ուղեցույցի օգտագործման կանոնները։', updated: 'Թարմացված է՝ Դեկտեմբեր 2026', sections: [{ heading: '1. Լիցենզիա', body: 'Փաթեթը նախատեսված է անձնական կամ ներքին թիմային օգտագործման համար։' }] },
        refund: { badge: 'Վճարում և վերադարձ', title: 'Վճարում և վերադարձի քաղաքականություն', subtitle: 'Պայմաններ՝ թվային փաթեթի վճարման և վերադարձի վերաբերյալ։', updated: 'Թարմացված է՝ Դեկտեմբեր 2026', sections: [{ heading: '1. Հաստատում', body: 'Հասանելիությունը բացվում է purchases աղյուսակում status = paid հաստատումից հետո։' }] },
        privacy: { badge: 'Գաղտնիություն', title: 'Գաղտնիության քաղաքականություն', subtitle: 'Ինչպես են պահվում հաշիվների և գնումների տվյալները։', updated: 'Թարմացված է՝ Դեկտեմբեր 2026', sections: [{ heading: '1. Supabase Auth և RLS', body: 'Օգտատերերի տվյալները պաշտպանված են Row Level Security կանոններով։' }] },
        cookies: { badge: 'Cookies', title: 'Cookies և տեղային պահոց', subtitle: 'Ֆունկցիոնալ նշիչների կիրառում։', updated: 'Թարմացված է՝ Դեկտեմբեր 2026', sections: [{ heading: '1. Բանալիներ', body: 'Օգտագործվում են Supabase սեսիայի տոկենները և տեղային նախասիրությունները։' }] },
        contact: { badge: 'Կապ', title: 'Կապ մեզ հետ', subtitle: 'Աջակցություն և առաջարկներ։', updated: 'Թարմացված է՝ Դեկտեմբեր 2026', sections: [{ heading: '1. Էլ․ փոստ', body: 'support@ai360-guide.am' }] }
    };

    const STORAGE_FAVORITES_KEY = 'ai360_favorite_prompts';
    let isUnlocked = false, demoRelocked = false, currencyMode = 'AMD', hasScrolledForPaid = false;
    let activeMainTab = 'modules', activeModuleCat = 'Բոլորը', activePromptCat = 'Բոլորը', activeToolCat = 'Բոլորը', activeGlossaryCat = 'Բոլորը', activeFaqCat = 'Բոլորը';
    let searchQuery = '', promptSearchQuery = '', toolSearchQuery = '', glossarySearchQuery = '', faqSearchQuery = '';
    let favoritePromptIds = new Set(), currentUser = null, purchaseRecords = [], authModalViewMode = 'login', currentModalItem = null, promptVarValues = {};
    let indexPollTimer = null, isRecoveryFlow = false;

    try { favoritePromptIds = new Set(JSON.parse(localStorage.getItem(STORAGE_FAVORITES_KEY) || '[]')); } catch (_) {}

    function showToast(msg) {
        const toast = document.createElement('div');
        toast.className = 'toast-leave px-4 py-3 rounded-2xl bg-charcoal text-white text-xs sm:text-sm font-medium shadow-xl border border-white/10';
        toast.textContent = msg;
        document.getElementById('toastContainer').appendChild(toast);
        requestAnimationFrame(() => toast.classList.replace('toast-leave', 'toast-enter'));
        setTimeout(() => { toast.classList.replace('toast-enter', 'toast-leave'); setTimeout(() => toast.remove(), 300); }, 2600);
    }

    function setAuthNotice(text, type = 'error') {
        const errEl = document.getElementById('authError');
        errEl.classList.remove('text-red-600', 'bg-red-50', 'border-red-200', 'text-emerald-700', 'bg-emerald-50', 'border-emerald-200');
        errEl.classList.add(...(type === 'success' ? ['text-emerald-700', 'bg-emerald-50', 'border-emerald-200'] : ['text-red-600', 'bg-red-50', 'border-red-200']));
        errEl.textContent = text;
        errEl.classList.remove('hidden');
    }

    function hasRecoveryInUrl() {
        const full = `${window.location.hash || ''}${window.location.search || ''}`.toLowerCase();
        return full.includes('type=recovery') || full.includes('/reset-password');
    }

    function hasPaidPurchase() { return purchaseRecords.some(p => p.status === 'paid'); }
    function hasPendingPurchase() { return purchaseRecords.some(p => p.status === 'pending'); }
    function isPackagePurchased() { return Boolean(currentUser?.email) && isUnlocked && !demoRelocked; }
    function isItemUnlocked(preview) { return isPackagePurchased() || Boolean(preview); }

    async function verifyPaidPurchaseFromDb(user) {
        if (!user?.id && !user?.email) return false;
        const email = (user.email || '').trim().toLowerCase();
        let query = sb.from('purchases').select('id, status').eq('status', 'paid').limit(1);
        if (user.id && email) query = query.or(`user_id.eq.${user.id},email.eq.${email}`);
        else if (user.id) query = query.eq('user_id', user.id);
        else query = query.eq('email', email);
        const { data, error } = await query;
        return !error && Array.isArray(data) && data.length > 0;
    }

    function applyTheme(theme) {
        const dark = theme === 'dark';
        document.documentElement.classList.toggle('dark-theme', dark);
        const icon = document.getElementById('themeIcon');
        const label = document.getElementById('themeLabel');
        if (icon) icon.textContent = dark ? '☀️' : '🌙';
        if (label) label.textContent = dark ? 'Բաց' : 'Մուգ';
        try { localStorage.setItem(STORAGE_THEME_KEY, dark ? 'dark' : 'light'); } catch (_) {}
    }

    function updateAccountHeaderUI() {
        const controls = document.getElementById('accountControls');
        const badge = document.getElementById('userAccountBadge');
        const label = document.getElementById('userDisplayLabel');
        if (currentUser?.email) {
            controls?.classList.add('hidden');
            badge?.classList.remove('hidden'); badge?.classList.add('flex');
            if (label) label.textContent = currentUser.user_metadata?.full_name || currentUser.user_metadata?.name || currentUser.email;
        } else {
            controls?.classList.remove('hidden');
            badge?.classList.add('hidden'); badge?.classList.remove('flex');
        }
    }

    function updateAccessUI() {
        const dbConfirmedPaid = Boolean(currentUser?.email) && hasPaidPurchase();
        const effectiveUnlocked = dbConfirmedPaid && !demoRelocked;
        const isPending = !effectiveUnlocked && hasPendingPurchase();

        const openCheckoutBtn = document.getElementById('openCheckoutBtn');
        const topBuyBtn = document.getElementById('topBuyBtn');

        document.getElementById('heroLockedBlock')?.classList.toggle('hidden', effectiveUnlocked);
        document.getElementById('unlockedBanner')?.classList.toggle('hidden', !effectiveUnlocked);

        if (topBuyBtn) {
            topBuyBtn.classList.toggle('hidden', effectiveUnlocked);
            topBuyBtn.textContent = isPending ? 'Հայտը սպասման մեջ է' : 'Գնել փաթեթը';
        }

        if (openCheckoutBtn) {
            if (dbConfirmedPaid) {
                openCheckoutBtn.textContent = 'Արդեն հասանելի';
                openCheckoutBtn.classList.remove('bg-charcoal', 'hover:bg-black');
                openCheckoutBtn.classList.add('bg-emerald-700', 'hover:bg-emerald-800');
            } else {
                openCheckoutBtn.classList.remove('bg-emerald-700', 'hover:bg-emerald-800');
                openCheckoutBtn.classList.add('bg-charcoal', 'hover:bg-black');
                openCheckoutBtn.textContent = isPending ? 'Հայտը սպասման մեջ է (բացել էջը)' : 'Ստանալ ամբողջական հասանելիություն';
            }
        }

        document.getElementById('relockDemoBtn')?.classList.toggle('hidden', !effectiveUnlocked);
        document.getElementById('footerRelockBtn')?.classList.toggle('hidden', !effectiveUnlocked);
        const statusText = document.getElementById('statusText');
        if (statusText) {
            statusText.textContent = !currentUser?.email
                ? 'Նախադիտում (Demo)'
                : (effectiveUnlocked ? 'Ամբողջական հասանելիություն ✓' : (isPending ? 'Սպասվում է հաստատմանը' : `Մուտք գործած է • ${currentUser.email}`));
        }
        const ownerText = document.getElementById('unlockedOwnerText');
        if (ownerText) {
            ownerText.textContent = currentUser?.email
                ? `Հաշիվ՝ ${currentUser.email} • Բոլոր բաժինները բաց են։`
                : '16 մոդուլ, 24 prompt, 13 AI գործիք և 36 տերմինանոց բառարան։';
        }
    }

    function updateCurrencyUI() {
        const amd = currencyMode === 'AMD';
        const priceMain = document.getElementById('priceMainDisplay');
        const priceOld = document.getElementById('priceOldDisplay');
        const currencyBtn = document.getElementById('currencyToggleBtn');
        const checkoutPrice = document.getElementById('checkoutPriceText');
        const payBtnText = document.getElementById('payBtnText');
        if (priceMain) priceMain.textContent = amd ? '12,900 ֏' : '$29';
        if (priceOld) priceOld.textContent = amd ? '24,000 ֏' : '$49';
        if (currencyBtn) currencyBtn.textContent = amd ? 'Ցույց տալ դոլարով ($29)' : 'Ցույց տալ դրամով (12,900 ֏)';
        if (checkoutPrice) checkoutPrice.textContent = amd ? '12,900 ֏' : '$29';
        if (payBtnText) payBtnText.textContent = amd ? 'Գրանցել հայտը (12,900 ֏)' : 'Գրանցել հայտը ($29)';
    }

    function stopPurchasesPolling() {
        if (indexPollTimer) { clearInterval(indexPollTimer); indexPollTimer = null; }
    }

    function startPurchasesPolling() {
        stopPurchasesPolling();
        if (!currentUser?.email) return;
        indexPollTimer = setInterval(async () => {
            if (isUnlocked && !demoRelocked) return;
            const { data } = await sb.auth.getSession();
            if (data?.session?.user?.email) await syncSupabaseSession(data.session, { silentToast: false });
        }, 6000);
    }

    async function syncSupabaseSession(session, opts = { silentToast: true }) {
        const wasUnlocked = isUnlocked;
        currentUser = session?.user || null;
        demoRelocked = false;
        updateAccountHeaderUI();

        if (!currentUser?.email) {
            stopPurchasesPolling();
            purchaseRecords = [];
            isUnlocked = false;
            hasScrolledForPaid = false;
            updateAccessUI(); renderCards(); renderPrompts(); renderTools();
            return;
        }

        const email = currentUser.email.toLowerCase();
        try {
            const { data, error } = await sb
                .from('purchases')
                .select('id, buyer_name, email, amount, method, status, created_at')
                .or(`user_id.eq.${currentUser.id},email.eq.${email}`)
                .order('created_at', { ascending: false });
            purchaseRecords = (!error && Array.isArray(data)) ? data : [];
            const dbPaid = await verifyPaidPurchaseFromDb(currentUser);
            isUnlocked = dbPaid && hasPaidPurchase();
        } catch (_) {
            purchaseRecords = [];
            isUnlocked = false;
        }

        updateAccountHeaderUI(); updateAccessUI(); renderCards(); renderPrompts(); renderTools();

        if (isUnlocked && !wasUnlocked) {
            if (!opts.silentToast) showToast('Վճարումը հաստատվեց՝ բոլոր 16 մոդուլները բաց են ✓');
            if (!hasScrolledForPaid) {
                hasScrolledForPaid = true;
                const target = document.getElementById('modulesSection') || document.getElementById('cardsGrid');
                if (target) setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 180);
            }
        }
        startPurchasesPolling();
    }

    function renderChips(containerId, categories, activeCat, onSelect) {
        const el = document.getElementById(containerId);
        if (!el) return;
        el.innerHTML = categories.map(cat => `<button type="button" data-cat="${cat}" class="shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${cat === activeCat ? 'bg-charcoal text-white border-charcoal' : 'bg-cardBg text-gray-600 border-borderSubtle hover:border-gold'}">${cat}</button>`).join('');
        el.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => onSelect(btn.getAttribute('data-cat'))));
    }

    function renderCards() {
        const list = DIRECTIONS.filter(d => (activeModuleCat === 'Բոլորը' || d.category === activeModuleCat) && (!searchQuery.trim() || d.title.toLowerCase().includes(searchQuery.trim().toLowerCase()) || d.shortDesc.toLowerCase().includes(searchQuery.trim().toLowerCase())));
        const grid = document.getElementById('cardsGrid');
        if (!grid) return;
        document.getElementById('emptyState')?.classList.toggle('hidden', list.length > 0);
        grid.innerHTML = list.map(d => {
            const locked = !isItemUnlocked(d.preview);
            return `
                <article data-id="${d.id}" class="module-card card-hover cursor-pointer bg-cardBg border border-borderSubtle rounded-2xl p-5 flex flex-col justify-between ${locked ? 'locked-card' : ''}">
                    <div class="${locked ? 'locked-card-content' : ''}">
                        <div class="flex items-center justify-between gap-2 mb-3">
                            <span class="px-2.5 py-0.5 rounded-full bg-goldSoft text-goldDark text-[11px] font-semibold">${d.category}</span>
                            <span class="text-[11px] font-semibold ${locked ? 'text-amber-700' : 'text-emerald-700'}">${locked ? '🔒 Կողպված' : (d.preview ? 'Անվճար' : 'Բաց է')}</span>
                        </div>
                        <h3 class="text-base font-bold text-charcoal mb-2">${d.id}. ${d.title}</h3>
                        <p class="text-xs sm:text-sm text-gray-600 leading-relaxed">${d.shortDesc}</p>
                    </div>
                    <div class="mt-4 pt-3 border-t border-borderSubtle/70 flex items-center justify-between text-xs font-semibold text-goldDark ${locked ? 'locked-card-content' : ''}">
                        <span>${locked ? 'Բացել վճարումով' : 'Բացել Prompt-ը'}</span>
                        <span>→</span>
                    </div>
                    ${locked ? `<div class="locked-overlay"><span class="locked-overlay-pill">🔒 Կողպված է</span><span class="text-xs font-semibold text-white/95">Բացելու համար ձեռք բեր փաթեթը</span></div>` : ''}
                </article>
            `;
        }).join('');
        grid.querySelectorAll('.module-card').forEach(card => card.addEventListener('click', () => openModuleModal(Number(card.getAttribute('data-id')))));
    }

    function getAllPrompts() {
        return [...DIRECTIONS.map(d => ({ id: d.id, title: d.title, category: d.category, prompt: d.prompt, preview: d.preview, source: 'Մոդուլ' })), ...BONUS_PROMPTS.map(b => ({ ...b, preview: false, source: 'Բոնուս' }))];
    }

    function renderPrompts() {
        const all = getAllPrompts();
        const list = all.filter(p => (activePromptCat === 'Բոլորը' || (activePromptCat === 'Սիրելիներ' ? favoritePromptIds.has(p.id) : p.category === activePromptCat)) && (!promptSearchQuery.trim() || p.title.toLowerCase().includes(promptSearchQuery.trim().toLowerCase()) || p.prompt.toLowerCase().includes(promptSearchQuery.trim().toLowerCase())));
        const grid = document.getElementById('promptsGrid');
        if (!grid) return;
        document.getElementById('promptsEmptyState')?.classList.toggle('hidden', list.length > 0);
        grid.innerHTML = list.map(p => {
            const locked = !isItemUnlocked(p.preview), fav = favoritePromptIds.has(p.id);
            return `
                <article class="bg-cardBg border border-borderSubtle rounded-2xl p-5 flex flex-col justify-between gap-4 ${locked ? 'locked-card' : ''}">
                    <div class="${locked ? 'locked-card-content' : ''}">
                        <div class="flex items-center justify-between gap-2 mb-2">
                            <span class="px-2.5 py-0.5 rounded-full bg-goldSoft text-goldDark text-[11px] font-semibold">${p.category} • ${p.source}</span>
                            <button type="button" data-fav="${p.id}" class="fav-btn text-sm ${fav ? 'text-amber-500' : 'text-gray-400'}">${fav ? '★' : '☆'}</button>
                        </div>
                        <h3 class="text-base font-bold text-charcoal mb-2">${p.title}</h3>
                        <p class="text-xs sm:text-sm text-gray-600 bg-bgMain border border-borderSubtle rounded-xl p-3">${p.prompt}</p>
                    </div>
                    <div class="flex items-center justify-between ${locked ? 'locked-card-content' : ''}">
                        <span class="text-[11px] text-gray-400">${locked ? 'Պահանջում է փաթեթ' : 'Պատրաստ է'}</span>
                        <button type="button" data-pid="${p.id}" class="prompt-action-btn px-3.5 py-1.5 rounded-xl ${locked ? 'bg-goldSoft text-goldDark' : 'bg-charcoal text-white'} text-xs font-semibold">${locked ? 'Բացել փաթեթը' : 'Պատճենել'}</button>
                    </div>
                    ${locked ? `<div class="locked-overlay"><span class="locked-overlay-pill">🔒 Կողպված է</span><span class="text-xs font-semibold text-white/95">Հասանելի է միայն փաթեթով</span></div>` : ''}
                </article>
            `;
        }).join('');
        grid.querySelectorAll('.fav-btn').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); const id = Number(btn.getAttribute('data-fav')); favoritePromptIds.has(id) ? favoritePromptIds.delete(id) : favoritePromptIds.add(id); try { localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify([...favoritePromptIds])); } catch (_) {} renderPrompts(); }));
        grid.querySelectorAll('.prompt-action-btn').forEach(btn => btn.addEventListener('click', () => { const item = all.find(x => x.id === Number(btn.getAttribute('data-pid'))); if (!item) return; if (!isItemUnlocked(item.preview)) { openCheckoutModal(); return; } navigator.clipboard?.writeText(item.prompt).catch(() => {}); showToast('Prompt-ը պատճենվեց'); }));
    }

    function renderTools() {
        const packagePaid = isPackagePurchased();
        const list = AI_TOOLS.filter(t =>
            (activeToolCat === 'Բոլորը' || t.category === activeToolCat) &&
            (!toolSearchQuery.trim() || t.name.toLowerCase().includes(toolSearchQuery.trim().toLowerCase()))
        );
        const grid = document.getElementById('toolsGrid');
        if (!grid) return;
        document.getElementById('toolsEmptyState')?.classList.toggle('hidden', list.length > 0);

        grid.innerHTML = list.map(t => {
            const locked = !packagePaid;
            const statusBadge = packagePaid
                ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Բաց է</span>`
                : `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">🔒 Կողպված</span>`;

            return `
                <article class="bg-cardBg border border-borderSubtle rounded-2xl p-5 flex flex-col justify-between gap-3 ${locked ? 'locked-card' : ''}">
                    <div class="${locked ? 'locked-card-content' : ''}">
                        <div class="flex items-center justify-between gap-2 mb-2">
                            <span class="px-2.5 py-0.5 rounded-full bg-goldSoft text-goldDark text-[11px] font-semibold">${t.category}</span>
                            ${statusBadge}
                        </div>
                        <h3 class="text-lg font-bold text-charcoal mb-1">${t.name}</h3>
                        <p class="text-xs sm:text-sm text-gray-600">${t.purpose}</p>
                    </div>
                    <div class="pt-3 border-t border-borderSubtle/70 flex items-center justify-between text-xs ${locked ? 'locked-card-content' : ''}">
                        <span class="text-gray-500">${t.bestUse}</span>
                        ${locked
                            ? '<button type="button" class="unlock-tool-btn text-goldDark font-semibold">Բացել</button>'
                            : `<span class="text-[11px] font-semibold text-emerald-700">${t.tier}</span>`
                        }
                    </div>
                    ${locked ? `<div class="locked-overlay"><span class="locked-overlay-pill">🔒 Կողպված է</span><span class="text-xs font-semibold text-white/95">Բացելու համար ձեռք բեր փաթեթը</span></div>` : ''}
                </article>
            `;
        }).join('');

        grid.querySelectorAll('.unlock-tool-btn').forEach(btn => btn.addEventListener('click', openCheckoutModal));
    }

    function renderGlossary() {
        const q = glossarySearchQuery.trim().toLowerCase();
        const list = AI_GLOSSARY.filter(g => (activeGlossaryCat === 'Բոլորը' || g.category === activeGlossaryCat) && (!q || g.term.toLowerCase().includes(q) || g.definition.toLowerCase().includes(q) || g.example.toLowerCase().includes(q)));
        document.getElementById('glossaryEmptyState')?.classList.toggle('hidden', list.length > 0);
        const grid = document.getElementById('glossaryGrid');
        if (grid) grid.innerHTML = list.map(g => `<article class="bg-cardBg border border-borderSubtle rounded-2xl p-5 space-y-2"><div class="flex items-center justify-between gap-2"><span class="px-2.5 py-0.5 rounded-full bg-goldSoft text-goldDark text-[11px] font-semibold">${g.category}</span><span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">Անվճար</span></div><h3 class="text-base font-bold text-charcoal">${g.term}</h3><p class="text-xs sm:text-sm text-gray-700">${g.definition}</p><p class="text-xs text-gray-500">Օրինակ՝ ${g.example}</p></article>`).join('');
    }

    function renderFaq() {
        const q = faqSearchQuery.trim().toLowerCase();
        const list = AI_FAQ.filter(f => (activeFaqCat === 'Բոլորը' || f.category === activeFaqCat) && (!q || f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q)));
        document.getElementById('faqEmptyState')?.classList.toggle('hidden', list.length > 0);
        const listEl = document.getElementById('faqList');
        if (listEl) listEl.innerHTML = list.map(f => `<details class="bg-cardBg border border-borderSubtle rounded-2xl p-5"><summary class="cursor-pointer list-none flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-charcoal"><span>${f.question}</span><span class="text-goldDark text-lg">+</span></summary><p class="mt-3 pt-3 border-t border-borderSubtle/70 text-xs sm:text-sm text-gray-600">${f.answer}</p></details>`).join('');
    }

    function showLegalPage(docKey, push = true) {
        const doc = LEGAL_DOCS[docKey]; if (!doc) return;
        document.getElementById('guideShell')?.classList.add('hidden');
        document.getElementById('legalPageView')?.classList.remove('hidden');
        document.getElementById('legalUrlBadge').textContent = `#/${docKey}`;
        document.getElementById('legalBadge').textContent = doc.badge;
        document.getElementById('legalTitle').textContent = doc.title;
        document.getElementById('legalSubtitle').textContent = doc.subtitle;
        document.getElementById('legalUpdated').textContent = doc.updated;
        document.getElementById('legalSections').innerHTML = doc.sections.map(s => `<article class="bg-cardBg border border-borderSubtle rounded-2xl p-6 shadow-sm"><h2 class="text-lg font-bold text-charcoal mb-2">${s.heading}</h2><p class="text-sm sm:text-base text-gray-700">${s.body}</p></article>`).join('');
        if (push) history.pushState({ view: 'legal', docKey }, '', `#/${docKey}`);
    }

    function switchMainTab(key, push = true) {
        activeMainTab = key;
        document.getElementById('legalPageView')?.classList.add('hidden');
        document.getElementById('guideShell')?.classList.remove('hidden');
        const map = {
            modules: 'modulesSection',
            prompts: 'promptsSection',
            tools: 'toolsSection',
            glossary: 'glossarySection',
            faq: 'faqSection'
        };
        const tabMap = {
            modules: 'tabModulesBtn',
            prompts: 'tabPromptsBtn',
            tools: 'tabToolsBtn',
            glossary: 'tabGlossaryBtn',
            faq: 'tabFaqBtn'
        };
        Object.entries(map).forEach(([k, id]) => document.getElementById(id)?.classList.toggle('hidden', k !== key));
        Object.entries(tabMap).forEach(([k, id]) => {
            const btn = document.getElementById(id);
            if (btn) {
                btn.className = k === key
                    ? 'main-tab-btn inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-charcoal text-white shadow-sm transition-all'
                    : 'main-tab-btn inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-gray-600 hover:text-charcoal hover:bg-bgMain transition-all';
            }
        });

        normalizeSectionSearchAndFilters();

        if (key === 'prompts') renderPrompts();
        else if (key === 'tools') renderTools();
        else if (key === 'glossary') renderGlossary();
        else if (key === 'faq') renderFaq();
        else renderCards();

        if (push) history.pushState({ view: 'tab', key }, '', `#/${key}`);
    }

    function openAuthModal(mode = 'login') {
        authModalViewMode = mode;
        const isProfile = mode === 'profile' && Boolean(currentUser?.email);
        document.getElementById('authModeTabs')?.classList.toggle('hidden', isProfile);
        document.getElementById('googleAuthBox')?.classList.toggle('hidden', isProfile);
        document.getElementById('authForm')?.classList.toggle('hidden', isProfile);
        document.getElementById('accountProfileView')?.classList.toggle('hidden', !isProfile);
        document.getElementById('authError')?.classList.add('hidden');
        if (isProfile) {
            document.getElementById('authBadge').textContent = 'Օգտատիրոջ պրոֆիլ';
            document.getElementById('authModalTitle').textContent = 'Իմ հաշիվը և գնումները';
            document.getElementById('profileNameText').textContent = currentUser.user_metadata?.full_name || currentUser.email.split('@')[0];
            document.getElementById('profileEmailText').textContent = currentUser.email;
            document.getElementById('profileProviderText').textContent = currentUser.app_metadata?.provider === 'google' ? 'Մուտք՝ Google OAuth' : 'Մուտք՝ Էլ․ հասցե';
            document.getElementById('profilePurchaseStatus').textContent = hasPaidPurchase() ? '✓ Հաստատված է (paid)' : (hasPendingPurchase() ? 'Սպասվում է հաստատմանը (pending)' : 'Փաթեթը դեռ paid չէ');
            document.getElementById('purchasesHistoryList').innerHTML = purchaseRecords.length === 0 ? '<div class="p-3.5 rounded-xl bg-bgMain border border-borderSubtle text-xs text-gray-500">Դեռ գնումներ չկան։</div>' : purchaseRecords.map(r => `<div class="p-3.5 rounded-xl bg-bgMain border border-borderSubtle text-xs space-y-1"><div class="flex justify-between font-bold text-charcoal"><span>${r.buyer_name}</span><span class="${r.status === 'paid' ? 'text-emerald-700' : 'text-amber-600'}">${r.amount} (${r.status})</span></div><div class="text-gray-600">${r.email}</div><div class="text-[11px] text-gray-400">${r.method} • ${new Date(r.created_at).toLocaleString('hy-AM')}</div></div>`).join('');
        } else {
            const reg = mode === 'register';
            document.getElementById('authModalTitle').textContent = reg ? 'Գրանցվել AI 360°-ում' : 'Մուտք գործել հաշիվ';
            document.getElementById('authNameField')?.classList.toggle('hidden', !reg);
            document.getElementById('authSubmitBtn').textContent = reg ? 'Ստեղծել հաշիվ' : 'Մուտք գործել';
        }
        const m = document.getElementById('authModal'); m?.classList.remove('hidden');
        requestAnimationFrame(() => { document.getElementById('authBackdrop')?.classList.remove('opacity-0'); document.getElementById('authPanel')?.classList.remove('opacity-0', 'translate-y-6'); });
    }
    function closeAuthModal() { document.getElementById('authBackdrop')?.classList.add('opacity-0'); document.getElementById('authPanel')?.classList.add('opacity-0', 'translate-y-6'); setTimeout(() => document.getElementById('authModal')?.classList.add('hidden'), 220); }

    function openResetPasswordModal() {
        isRecoveryFlow = true;
        document.getElementById('resetError')?.classList.add('hidden');
        document.getElementById('newPasswordInput').value = '';
        document.getElementById('confirmPasswordInput').value = '';
        const m = document.getElementById('resetPasswordModal'); m?.classList.remove('hidden');
        requestAnimationFrame(() => { document.getElementById('resetBackdrop')?.classList.remove('opacity-0'); document.getElementById('resetPanel')?.classList.remove('opacity-0', 'translate-y-6'); });
    }
    function closeResetPasswordModal() { isRecoveryFlow = false; document.getElementById('resetBackdrop')?.classList.add('opacity-0'); document.getElementById('resetPanel')?.classList.add('opacity-0', 'translate-y-6'); setTimeout(() => document.getElementById('resetPasswordModal')?.classList.add('hidden'), 220); }

    async function fetchCustomerProfile(user) {
        if (!user?.email) return { fullName: '', email: '' };
        const email = user.email.toLowerCase();
        let fullName = user.user_metadata?.full_name || user.user_metadata?.name || '';
        try {
            const { data, error } = await sb.from('profiles').select('full_name, email').eq('id', user.id).maybeSingle();
            if (!error && data?.full_name) fullName = data.full_name;
        } catch (_) {}
        if (!fullName) fullName = email.split('@')[0];
        return { fullName, email };
    }

    async function openCheckoutModal() {
        document.getElementById('checkoutError')?.classList.add('hidden');
        document.getElementById('checkoutFormView')?.classList.remove('hidden');
        document.getElementById('checkoutProcessingView')?.classList.add('hidden');

        if (currentUser?.email) {
            const confirmedPaid = await verifyPaidPurchaseFromDb(currentUser);
            if (confirmedPaid || hasPaidPurchase()) {
                isUnlocked = true;
                updateAccessUI();
                renderCards();
                renderPrompts();
                renderTools();
                const target = document.getElementById('modulesSection') || document.getElementById('cardsGrid');
                target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                showToast('Փաթեթն արդեն հաստատված և հասանելի է ✓');
                return;
            }
            if (hasPendingPurchase()) {
                const pending = purchaseRecords.find(p => p.status === 'pending');
                showToast('Դուք արդեն ունեք սպասման մեջ (pending) հայտ։');
                const paymentUrl = `./payment.html?email=${encodeURIComponent(currentUser.email.toLowerCase())}&amount=${encodeURIComponent(pending?.amount || '12,900 ֏')}&method=${encodeURIComponent(pending?.method || 'Փոխանցում')}`;
                window.open(paymentUrl, '_blank', 'noopener');
                return;
            }
        }

        const nameInput = document.getElementById('buyerName');
        const emailInput = document.getElementById('buyerEmail');

        if (currentUser?.email) {
            const profile = await fetchCustomerProfile(currentUser);
            nameInput.value = profile.fullName;
            emailInput.value = profile.email;
        } else {
            nameInput.value = '';
            emailInput.value = '';
        }

        const m = document.getElementById('checkoutModal'); m?.classList.remove('hidden');
        requestAnimationFrame(() => { document.getElementById('checkoutBackdrop')?.classList.remove('opacity-0'); document.getElementById('checkoutPanel')?.classList.remove('opacity-0', 'translate-y-6'); });
    }
    function closeCheckoutModal() { document.getElementById('checkoutBackdrop')?.classList.add('opacity-0'); document.getElementById('checkoutPanel')?.classList.add('opacity-0', 'translate-y-6'); setTimeout(() => document.getElementById('checkoutModal')?.classList.add('hidden'), 220); }

    function openModuleModal(id) {
        const d = DIRECTIONS.find(x => x.id === id); if (!d) return;
        if (!isItemUnlocked(d.preview)) { openCheckoutModal(); return; }
        currentModalItem = d; promptVarValues = {};
        document.getElementById('modalBadge').textContent = d.category;
        document.getElementById('modalTitle').textContent = `${d.id}. ${d.title}`;
        document.getElementById('modalDescription').textContent = d.description;
        document.getElementById('modalUseCase').textContent = d.useCase;
        document.getElementById('modalToolsLogic').textContent = d.toolsLogic;
        document.getElementById('modalChecklist').innerHTML = d.checklist.map(c => `<li class="flex items-center gap-2.5 text-xs sm:text-sm text-gray-700"><input type="checkbox" class="rounded border-borderSubtle text-gold focus:ring-gold" /><span>${c}</span></li>`).join('');
        const vars = [...new Set([...d.prompt.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]))];
        const box = document.getElementById('promptVarsBox'), inputs = document.getElementById('promptVarsInputs');
        if (vars.length > 0) {
            box.classList.remove('hidden');
            inputs.innerHTML = vars.map(v => `<input type="text" data-var="${v}" placeholder="${v}" class="prompt-var-input px-3 py-2 rounded-xl border border-gold/40 bg-cardBg text-xs sm:text-sm text-charcoal" />`).join('');
            inputs.querySelectorAll('.prompt-var-input').forEach(inp => inp.addEventListener('input', () => { promptVarValues[inp.getAttribute('data-var')] = inp.value; updateModalPromptText(); }));
        } else box.classList.add('hidden');
        updateModalPromptText();
        const m = document.getElementById('detailModal'); m?.classList.remove('hidden');
        requestAnimationFrame(() => { document.getElementById('modalBackdrop')?.classList.remove('opacity-0'); document.getElementById('modalPanel')?.classList.remove('opacity-0', 'translate-y-6'); });
    }
    function updateModalPromptText() {
        if (!currentModalItem) return;
        let text = currentModalItem.prompt;
        Object.entries(promptVarValues).forEach(([k, v]) => { if (v.trim()) text = text.replaceAll(`[${k}]`, v.trim()); });
        document.getElementById('modalPrompt').textContent = text;
    }
    function closeDetailModal() { document.getElementById('modalBackdrop')?.classList.add('opacity-0'); document.getElementById('modalPanel')?.classList.add('opacity-0', 'translate-y-6'); setTimeout(() => document.getElementById('detailModal')?.classList.add('hidden'), 220); }

    document.getElementById('themeToggleBtn')?.addEventListener('click', () => applyTheme(document.documentElement.classList.contains('dark-theme') ? 'light' : 'dark'));
    document.getElementById('currencyToggleBtn')?.addEventListener('click', () => { currencyMode = currencyMode === 'AMD' ? 'USD' : 'AMD'; updateCurrencyUI(); });
    document.getElementById('openLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
    document.getElementById('openRegisterBtn')?.addEventListener('click', () => openAuthModal('register'));
    document.getElementById('openProfileBtn')?.addEventListener('click', () => openAuthModal('profile'));
    document.getElementById('closeAuthBtn')?.addEventListener('click', closeAuthModal);
    document.getElementById('authBackdrop')?.addEventListener('click', closeAuthModal);
    document.getElementById('authSwitchLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
    document.getElementById('authSwitchRegisterBtn')?.addEventListener('click', () => openAuthModal('register'));
    document.getElementById('closeResetBtn')?.addEventListener('click', closeResetPasswordModal);
    document.getElementById('resetBackdrop')?.addEventListener('click', closeResetPasswordModal);

    document.getElementById('googleLoginBtn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        if (window.location.protocol === 'file:') { setAuthNotice('Google մուտքի համար բացիր կայքը HTTP սերվերով կամ GitHub Pages-ով։', 'error'); return; }
        const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${window.location.pathname}`, queryParams: { prompt: 'select_account' } } });
        if (error) showToast('Google մուտքի սխալ');
    });

    const logoutHandler = async () => { stopPurchasesPolling(); await sb.auth.signOut(); closeAuthModal(); showToast('Դուրս եկաք հաշվից'); };
    document.getElementById('logoutBtn')?.addEventListener('click', logoutHandler);
    document.getElementById('profileLogoutBtn')?.addEventListener('click', logoutHandler);

    document.getElementById('forgotPasswordBtn')?.addEventListener('click', async () => {
        const email = document.getElementById('authEmail').value.trim().toLowerCase();
        if (!email || !email.includes('@')) { setAuthNotice('Նախ մուտքագրիր այն էլ․ հասցեն, որին ուղարկենք վերականգնման հղումը։', 'error'); return; }
        if (window.location.protocol === 'file:') { setAuthNotice('Գաղտնաբառի վերականգնման համար բացիր կայքը HTTP սերվերով կամ GitHub Pages-ով։', 'error'); return; }
        const redirectTo = `${window.location.origin}${window.location.pathname}#/reset-password`;
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) { setAuthNotice(error.message, 'error'); return; }
        setAuthNotice('Վերականգնման հղումն ուղարկվեց։ Ստուգիր մուտքային նամակները կամ Spam-ը։', 'success');
        showToast('Գաղտնաբառի վերականգնման նամակն ուղարկվեց');
    });

    document.getElementById('authForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('authEmail').value.trim().toLowerCase();
        const password = document.getElementById('authPassword').value;
        const fullName = document.getElementById('authFullName').value.trim();
        document.getElementById('authError')?.classList.add('hidden');
        if (!email || !email.includes('@')) { setAuthNotice('Մուտքագրեք վավեր էլ․ հասցե։', 'error'); return; }
        if (!password || password.length < 6) { setAuthNotice('Գաղտնաբառը պետք է լինի առնվազն 6 նիշ։', 'error'); return; }

        if (authModalViewMode === 'register') {
            const res = await sb.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
            if (res.error) { setAuthNotice(res.error.message, 'error'); return; }
            const alreadyExists = res.data?.user && Array.isArray(res.data.user.identities) && res.data.user.identities.length === 0;
            if (alreadyExists) { setAuthNotice('Այս Gmail-ով հաշիվ արդեն գոյություն ունի։ Օգտագործիր Google մուտքը կամ «Մոռացել եմ գաղտնաբառը»։', 'error'); return; }
            if (!res.data?.session) { setAuthNotice('Հաշիվը ստեղծվեց։ Եթե միացված է էլ․ փոստի հաստատումը, նախ հաստատիր նամակով։', 'success'); return; }
            closeAuthModal(); showToast('Գրանցումը հաջողվեց ✓');
            return;
        }

        const res = await sb.auth.signInWithPassword({ email, password });
        if (res.error) {
            const code = res.error.code || '';
            const msg = res.error.message || '';
            if (code === 'email_not_confirmed' || msg.toLowerCase().includes('not confirmed')) setAuthNotice('Էլ․ փոստը դեռ հաստատված չէ։', 'error');
            else if (code === 'invalid_credentials' || msg.toLowerCase().includes('invalid login')) setAuthNotice('Սխալ էլ․ փոստ կամ գաղտնաբառ։', 'error');
            else setAuthNotice(msg, 'error');
            return;
        }
        closeAuthModal(); showToast('Հաջողությամբ մուտք գործեցիք ✓');
    });

    document.getElementById('resetPasswordForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pass = document.getElementById('newPasswordInput').value;
        const confirm = document.getElementById('confirmPasswordInput').value;
        const errEl = document.getElementById('resetError');
        const btn = document.getElementById('resetSubmitBtn');
        errEl?.classList.add('hidden');
        if (!pass || pass.length < 6) { errEl.textContent = 'Գաղտնաբառը պետք է լինի առնվազն 6 նիշ։'; errEl.classList.remove('hidden'); return; }
        if (pass !== confirm) { errEl.textContent = 'Գաղտնաբառերը չեն համընկնում։'; errEl.classList.remove('hidden'); return; }
        btn.disabled = true;
        const { data, error } = await sb.auth.updateUser({ password: pass });
        btn.disabled = false;
        if (error) { errEl.textContent = error.message; errEl.classList.remove('hidden'); return; }
        closeResetPasswordModal();
        window.history.replaceState({}, document.title, `${window.location.origin}${window.location.pathname}#/modules`);
        if (data?.user) {
            const { data: sessionData } = await sb.auth.getSession();
            await syncSupabaseSession(sessionData.session);
        }
        showToast('Նոր գաղտնաբառը պահպանվեց ✓');
    });

    document.getElementById('openCheckoutBtn')?.addEventListener('click', openCheckoutModal);
    document.getElementById('topBuyBtn')?.addEventListener('click', openCheckoutModal);
    document.getElementById('closeCheckoutBtn')?.addEventListener('click', closeCheckoutModal);
    document.getElementById('checkoutBackdrop')?.addEventListener('click', closeCheckoutModal);

    document.getElementById('checkoutForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nameVal = document.getElementById('buyerName').value.trim();
        const emailVal = document.getElementById('buyerEmail').value.trim().toLowerCase();
        const errEl = document.getElementById('checkoutError'); errEl?.classList.add('hidden');
        if (!nameVal || !emailVal || !emailVal.includes('@')) { errEl.textContent = 'Լրացրեք անունը և էլ․ հասցեն։'; errEl.classList.remove('hidden'); return; }
        if (!currentUser?.email) { errEl.textContent = 'Նախ մուտք գործիր Google-ով կամ հաշվով։'; errEl.classList.remove('hidden'); return; }

        const accountEmail = currentUser.email.toLowerCase();
        document.getElementById('checkoutFormView')?.classList.add('hidden');
        document.getElementById('checkoutProcessingView')?.classList.remove('hidden');

        const { data: existingRows, error: checkErr } = await sb
            .from('purchases')
            .select('id, status, amount, method')
            .or(`user_id.eq.${currentUser.id},email.eq.${accountEmail}`)
            .in('status', ['pending', 'paid'])
            .limit(1);

        if (!checkErr && existingRows && existingRows.length > 0) {
            const existing = existingRows[0];
            document.getElementById('checkoutProcessingView')?.classList.add('hidden');
            document.getElementById('checkoutFormView')?.classList.remove('hidden');
            if (existing.status === 'paid') {
                errEl.textContent = 'Այս հաշվով փաթեթն արդեն գնված է (մեկ հաշիվ = մեկ գնում)։';
                errEl.classList.remove('hidden');
                showToast('Փաթեթն արդեն գնված է ✓');
                return;
            }
            errEl.textContent = 'Դուք արդեն ունեք չհաստատված (pending) հայտ։ Բացվում է փոխանցման էջը։';
            errEl.classList.remove('hidden');
            const paymentUrl = `./payment.html?email=${encodeURIComponent(accountEmail)}&amount=${encodeURIComponent(existing.amount || '12,900 ֏')}&method=${encodeURIComponent(existing.method || 'Փոխանցում')}`;
            window.open(paymentUrl, '_blank', 'noopener');
            return;
        }

        const amountLabel = currencyMode === 'AMD' ? '12,900 ֏' : '$29';
        const methodLabel = 'Փոխանցում';

        const { error } = await sb.from('purchases').insert({
            user_id: currentUser.id,
            email: accountEmail,
            buyer_name: nameVal,
            amount: amountLabel,
            method: methodLabel,
            status: 'pending'
        });

        if (error) {
            document.getElementById('checkoutProcessingView')?.classList.add('hidden');
            document.getElementById('checkoutFormView')?.classList.remove('hidden');
            errEl.textContent = error.code === '23505'
                ? 'Այս հաշվով արդեն գրանցված է ակտիվ կամ հաստատված գնում։'
                : 'Հայտի գրանցման սխալ․ ' + error.message;
            errEl.classList.remove('hidden');
            return;
        }

        const { data: sessionData } = await sb.auth.getSession();
        await syncSupabaseSession(sessionData.session);
        closeCheckoutModal();

        const paymentUrl = `./payment.html?email=${encodeURIComponent(accountEmail)}&amount=${encodeURIComponent(amountLabel)}&method=${encodeURIComponent(methodLabel)}`;
        window.open(paymentUrl, '_blank', 'noopener');
        showToast('Հայտը գրանցվեց (pending)։ Բացվեց փոխանցման էջը');
    });

    const relock = () => { demoRelocked = true; updateAccessUI(); renderCards(); renderPrompts(); renderTools(); showToast('Նախադիտման ռեժիմ'); };
    document.getElementById('relockDemoBtn')?.addEventListener('click', relock);
    document.getElementById('bannerRelockBtn')?.addEventListener('click', relock);
    document.getElementById('footerRelockBtn')?.addEventListener('click', relock);
    document.getElementById('closeModalBtn')?.addEventListener('click', closeDetailModal);
    document.getElementById('modalBackdrop')?.addEventListener('click', closeDetailModal);
    document.getElementById('copyPromptBtn')?.addEventListener('click', () => { navigator.clipboard?.writeText(document.getElementById('modalPrompt').textContent).catch(() => {}); showToast('Prompt-ը պատճենվեց'); });

    document.getElementById('tabModulesBtn')?.addEventListener('click', () => switchMainTab('modules'));
    document.getElementById('tabPromptsBtn')?.addEventListener('click', () => switchMainTab('prompts'));
    document.getElementById('tabToolsBtn')?.addEventListener('click', () => switchMainTab('tools'));
    document.getElementById('tabGlossaryBtn')?.addEventListener('click', () => switchMainTab('glossary'));
    document.getElementById('tabFaqBtn')?.addEventListener('click', () => switchMainTab('faq'));
    document.querySelector('[data-home-link]')?.addEventListener('click', (e) => { e.preventDefault(); switchMainTab('modules'); });
    document.getElementById('backFromLegalBtn')?.addEventListener('click', () => switchMainTab(activeMainTab || 'modules'));
    document.querySelectorAll('[data-legal-doc]').forEach(link => link.addEventListener('click', (e) => { e.preventDefault(); showLegalPage(link.getAttribute('data-legal-doc')); }));

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (!document.getElementById('resetPasswordModal')?.classList.contains('hidden')) closeResetPasswordModal();
        else if (!document.getElementById('authModal')?.classList.contains('hidden')) closeAuthModal();
        else if (!document.getElementById('checkoutModal')?.classList.contains('hidden')) closeCheckoutModal();
        else if (!document.getElementById('detailModal')?.classList.contains('hidden')) closeDetailModal();
    });

    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const syncSearchClear = () => { clearSearchBtn?.classList.toggle('hidden', !searchQuery.trim()); };

    document.getElementById('searchInput')?.addEventListener('input', (e) => { searchQuery = e.target.value; syncSearchClear(); renderCards(); });
    clearSearchBtn?.addEventListener('click', () => { searchQuery = ''; document.getElementById('searchInput').value = ''; syncSearchClear(); renderCards(); });
    document.getElementById('promptsSearchInput')?.addEventListener('input', (e) => { promptSearchQuery = e.target.value; renderPrompts(); });
    document.getElementById('toolsSearchInput')?.addEventListener('input', (e) => { toolSearchQuery = e.target.value; renderTools(); });
    document.getElementById('glossarySearchInput')?.addEventListener('input', (e) => { glossarySearchQuery = e.target.value; renderGlossary(); });
    document.getElementById('faqSearchInput')?.addEventListener('input', (e) => { faqSearchQuery = e.target.value; renderFaq(); });
    document.getElementById('resetModulesBtn')?.addEventListener('click', () => { activeModuleCat = 'Բոլորը'; searchQuery = ''; document.getElementById('searchInput').value = ''; syncSearchClear(); initFilters(); renderCards(); });

    function normalizeSectionSearchAndFilters() {
        const sections = [
            { searchId: 'searchInput', filterId: 'filterContainer' },
            { searchId: 'promptsSearchInput', filterId: 'promptsFilterContainer' },
            { searchId: 'toolsSearchInput', filterId: 'toolsFilterContainer' },
            { searchId: 'glossarySearchInput', filterId: 'glossaryFilterContainer' },
            { searchId: 'faqSearchInput', filterId: 'faqFilterContainer' }
        ];

        sections.forEach(({ searchId, filterId }) => {
            const input = document.getElementById(searchId);
            const filterEl = document.getElementById(filterId);
            if (!input || !filterEl) return;

            const searchWrapper = input.closest('[class*="relative"], [class*="flex"], form, div') || input.parentElement;
            const parent = searchWrapper?.parentElement;
            if (!parent) return;

            if (filterEl.parentElement !== parent || filterEl.previousElementSibling !== searchWrapper) {
                searchWrapper.insertAdjacentElement('afterend', filterEl);
            }

            parent.classList.add('ai360-toolbar-stack');
            searchWrapper.classList.add('ai360-search-row');
            filterEl.classList.add('ai360-filter-row');
        });
    }

    function initFilters() {
        renderChips('filterContainer', MODULE_CATEGORIES, activeModuleCat, (c) => { activeModuleCat = c; initFilters(); renderCards(); });
        renderChips('promptsFilterContainer', ['Բոլորը', 'Սիրելիներ', ...MODULE_CATEGORIES.slice(1)], activePromptCat, (c) => { activePromptCat = c; initFilters(); renderPrompts(); });
        renderChips('toolsFilterContainer', TOOL_CATEGORIES, activeToolCat, (c) => { activeToolCat = c; initFilters(); renderTools(); });
        renderChips('glossaryFilterContainer', GLOSSARY_CATEGORIES, activeGlossaryCat, (c) => { activeGlossaryCat = c; initFilters(); renderGlossary(); });
        renderChips('faqFilterContainer', FAQ_CATEGORIES, activeFaqCat, (c) => { activeFaqCat = c; initFilters(); renderFaq(); });
        normalizeSectionSearchAndFilters();
    }

    const promptsCountEl = document.getElementById('promptsTabCount');
    const glossaryCountEl = document.getElementById('glossaryTabCount');
    const faqCountEl = document.getElementById('faqTabCount');
    if (promptsCountEl) promptsCountEl.textContent = String(getAllPrompts().length);
    if (glossaryCountEl) glossaryCountEl.textContent = String(AI_GLOSSARY.length);
    if (faqCountEl) faqCountEl.textContent = String(AI_FAQ.length);

    applyTheme(applySavedThemeToDocument());
    updateAccountHeaderUI(); updateCurrencyUI(); updateAccessUI();
    initFilters(); renderCards(); renderPrompts(); renderTools(); renderGlossary(); renderFaq();

    const hadRecoveryParam = hasRecoveryInUrl();

    sb.auth.onAuthStateChange(async (event, session) => {
        await syncSupabaseSession(session);
        if (event === 'PASSWORD_RECOVERY') { closeAuthModal(); openResetPasswordModal(); return; }
        if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user?.email && !isRecoveryFlow && !hasRecoveryInUrl()) {
            if (window.location.search.includes('code=') || window.location.hash.includes('access_token=')) {
                window.history.replaceState({}, document.title, `${window.location.origin}${window.location.pathname}#/modules`);
            }
            closeAuthModal();
        }
    });

    (async () => {
        const code = new URL(window.location.href).searchParams.get('code');
        if (code && typeof sb.auth.exchangeCodeForSession === 'function') {
            try { await sb.auth.exchangeCodeForSession(code); } catch (_) {}
        }
        const { data } = await sb.auth.getSession();
        await syncSupabaseSession(data.session);
        if (hadRecoveryParam && data.session) { closeAuthModal(); openResetPasswordModal(); }
    })();
}
