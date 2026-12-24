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
            if (isApproved) { clearInterval(timerInterval); timerInterval = null; return; }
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
        try { sessionStorage.removeItem(deadlineKey); sessionStorage.removeItem(awaitingSendKey); } catch (_) {}
        if (recordAmount) document.getElementById('pAmount').textContent = recordAmount;
        pStatus.textContent = 'Արդեն գնված է (paid)';
        pStatus.className = 'font-semibold text-emerald-700 text-right';
        topBadge.textContent = 'Արդեն գնված է • Հաստատված';
        topBadge.className = 'inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200 mb-2';
        introText.textContent = 'Այս հաշվով AI 360° փաթեթն արդեն գնված և հաստատված է։';
        transferSection?.classList.add('hidden');
        [copyDestBtn, sendGmailBtn, copyTextBtn].forEach((btn) => { if (btn) { btn.disabled = true; btn.classList.add('hidden'); } });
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
        } catch (_) {}
    }

    async function pollPurchaseStatus() {
        if (isApproved) return;
        if (!userId && (!email || email === '—')) return;
        let query = sb.from('purchases').select('status, amount').eq('status', 'paid').order('created_at', { ascending: false }).limit(1);
        query = userId ? query.eq('user_id', userId) : query.eq('email', email);
        const { data, error } = await query;
        if (!error && data?.[0]?.status === 'paid') setApprovedUI(data[0].amount);
        else if (!timerInterval) pStatus.textContent = STATUS_LABEL;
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
    window.addEventListener('focus', () => { applySavedThemeToDocument(); beginSentTimerIfNeeded(); pollPurchaseStatus(); });
    window.addEventListener('storage', (e) => { if (e.key === STORAGE_THEME_KEY) applySavedThemeToDocument(); });

    copyDestBtn?.addEventListener('click', async () => {
        if (isApproved) return;
        try { await navigator.clipboard.writeText(`${dest} | ${note}`); statusEl.textContent = 'Փոխանցման տվյալները պատճենվեցին։'; }
        catch (_) { statusEl.textContent = 'Չհաջողվեց պատճենել։'; }
    });

    sendGmailBtn?.addEventListener('click', async () => {
        if (isApproved) return;
        try { await navigator.clipboard.writeText(getConfirmationBody()); sessionStorage.setItem(awaitingSendKey, '1'); } catch (_) {}
        window.open(getGmailUrl(), '_blank', 'noopener');
        statusEl.textContent = 'Gmail-ը բացվեց։';
    });

    copyTextBtn?.addEventListener('click', async () => {
        if (isApproved) return;
        try {
            await navigator.clipboard.writeText(getConfirmationBody());
            const deadline = Date.now() + FIVE_MINUTES_MS;
            sessionStorage.setItem(deadlineKey, String(deadline));
            startCountdownFrom(deadline);
            statusEl.textContent = 'Տեքստը պատճենվեց, հետհաշվարկը սկսվեց։';
        } catch (_) { statusEl.textContent = 'Չհաջողվեց պատճենել։'; }
    });

    initSessionAndCheckPaid();
    pollTimer = setInterval(pollPurchaseStatus, 5000);
}

if (IS_PAYMENT_PAGE) {
    initPaymentPage();
} else {
    const MODULE_CATEGORIES = ['Բոլորը', 'Հիմունքներ', 'Բիզնես և Վաճառք', 'Կոնտենտ և Դիզայն', 'Տեխնիկական և Տվյալներ', 'Աշխատանք և Առօրյա'];
    const DIRECTIONS = [
        { id: 1, preview: true, title: 'Հիմունքներ և անվտանգություն', category: 'Հիմունքներ', shortDesc: 'Ինչ է AI-ը, սահմանափակումները և տվյալների պաշտպանությունը։', description: 'Անվտանգության և հալյուցինացիաների հիմունքներ։', useCase: 'Թիմային կանոնների սահմանում։', toolsLogic: 'ChatGPT / Claude / Gemini։', prompt: 'Բացատրիր [ոլորտի անունը] ոլորտում AI-ի անվտանգ կիրառումը։', checklist: ['Հանե՞լ ես անձնական տվյալները։'] },
        { id: 2, preview: true, title: 'Prompt Engineering-ի հիմքեր', category: 'Հիմունքներ', shortDesc: 'Դեր, համատեքստ, սահմանափակումներ և ֆորմատ։', description: 'Ճիշտ հարցադրում կազմելու արվեստը։', useCase: 'Պատասխանների բարելավում։', toolsLogic: 'Ցանկացած LLM։', prompt: 'Բարելավիր հետևյալ prompt-ը՝ «[սևագիր prompt]»։', checklist: ['Կա՞ կոնկրետ ֆորմատ։'] },
        { id: 3, preview: false, title: 'Մարքեթինգ և SMM', category: 'Բիզնես և Վաճառք', shortDesc: 'Կոնտենտ պլաններ, hook-եր և արշավների կառուցվածք։', description: 'Սոցցանցերի ռազմավարություն։', useCase: 'Instagram / TikTok։', toolsLogic: 'ChatGPT + Canva։', prompt: 'Կազմիր 14-օրյա SMM կոնտենտ պլան [բրենդի անունը] համար։', checklist: ['Կա՞ հստակ CTA։'] },
        { id: 4, preview: false, title: 'Վաճառք և CRM', category: 'Բիզնես և Վաճառք', shortDesc: 'Առաջարկներ և follow-up։', description: 'Վաճառքի սցենարներ։', useCase: 'B2B / B2C։', toolsLogic: 'Claude / ChatGPT։', prompt: 'Գրիր follow-up նամակ [հաճախորդի անունը] հաճախորդին։', checklist: ['Ներառվա՞ծ է հաջորդ քայլը։'] },
        { id: 5, preview: false, title: 'E-commerce և Shopify', category: 'Բիզնես և Վաճառք', shortDesc: 'Ապրանքի նկարագրություններ և SEO։', description: 'Օնլայն խանութի կոնվերսիա։', useCase: 'Քարտերի օպտիմալացում։', toolsLogic: 'ChatGPT։', prompt: 'Գրիր ապրանքի նկարագրություն [ապրանքի անունը] համար։', checklist: ['Հստա՞կ են չափսերը։'] },
        { id: 6, preview: false, title: 'Պատկերի գեներացիա', category: 'Կոնտենտ և Դիզայն', shortDesc: 'Studio լուսանկարներ և ոճեր։', description: 'Տեսողական նյութեր։', useCase: 'Բաներներ։', toolsLogic: 'Midjourney / Gemini։', prompt: 'Ստեղծիր studio լուսանկար [ապրանքի անունը] համար։', checklist: ['Չկա՞ն աղավաղված տեքստեր։'] },
        { id: 7, preview: false, title: 'Տեսանյութ և Reels', category: 'Կոնտենտ և Դիզայն', shortDesc: 'Սցենարներ և մոնտաժ։', description: 'Կարճ հոլովակներ։', useCase: 'Reels / Shorts։', toolsLogic: 'CapCut AI։', prompt: 'Գրիր Reels-ի սցենար [թեմայի անունը] թեմայով։', checklist: ['Կա՞ hook։'] },
        { id: 8, preview: false, title: 'Ձայն և Ավատարներ', category: 'Կոնտենտ և Դիզայն', shortDesc: 'Voiceover և հնչյունավորում։', description: 'Աուդիո ներկայացումներ։', useCase: 'Հոլովակներ։', toolsLogic: 'ElevenLabs։', prompt: 'Պատրաստիր voiceover տեքստ [թեմայի անունը] մասին։', checklist: ['Արտասանությունը բնական է՞։'] },
        { id: 9, preview: false, title: 'Կոդ և Vibe Coding', category: 'Տեխնիկական և Տվյալներ', shortDesc: 'Landing էջեր և debug։', description: 'Նախատիպերի ստեղծում։', useCase: 'MVP։', toolsLogic: 'Cursor / Claude։', prompt: 'Գրիր կոդ [ֆունկցիայի նպատակը] խնդրի համար։', checklist: ['Կա՞ error handling։'] },
        { id: 10, preview: false, title: 'Տվյալների վերլուծություն', category: 'Տեխնիկական և Տվյալներ', shortDesc: 'Աղյուսակներ և KPI։', description: 'Թվային վերլուծություն։', useCase: 'Հաշվետվություններ։', toolsLogic: 'ChatGPT։', prompt: 'Վերլուծիր [տվյալների աղբյուրը] տվյալները։', checklist: ['Ստուգվա՞ծ են բանաձևերը։'] },
        { id: 11, preview: false, title: 'Ավտոմատացում և Agents', category: 'Տեխնիկական և Տվյալներ', shortDesc: 'Trigger → Action հոսքեր։', description: 'Պրոցեսների ավտոմատացում։', useCase: 'CRM։', toolsLogic: 'Zapier / Make։', prompt: 'Նախագծիր workflow [սկզբնական trigger] հոսքի համար։', checklist: ['Կա՞ fallback։'] },
        { id: 12, preview: false, title: 'Հետազոտություն և RAG', category: 'Տեխնիկական և Տվյալներ', shortDesc: 'Փաստաթղթերի ամփոփում։', description: 'Աղբյուրների համեմատություն։', useCase: 'Շուկա։', toolsLogic: 'Perplexity։', prompt: 'Ամփոփիր [փաստաթղթի թեման] նյութը։', checklist: ['Նշվա՞ծ են աղբյուրները։'] },
        { id: 13, preview: false, title: 'Նամակագրություն և PR', category: 'Աշխատանք և Առօրյա', shortDesc: 'Պաշտոնական նամակներ։', description: 'Հաղորդակցություն։', useCase: 'Գործընկերներ։', toolsLogic: 'Claude։', prompt: 'Գրիր նամակ [հասցեատերը] հասցեատիրոջը։', checklist: ['Պահպանվա՞ծ է տոնը։'] },
        { id: 14, preview: false, title: 'Կրթություն և Ուսուցում', category: 'Աշխատանք և Առօրյա', shortDesc: 'Թեմաների բացատրություն։', description: 'AI դաստիարակ։', useCase: 'Ուսուցում։', toolsLogic: 'Gemini։', prompt: 'Բացատրիր [թեմայի անունը] թեման։', checklist: ['Կա՞ վարժություն։'] },
        { id: 15, preview: false, title: 'Ժամանակի կառավարում', category: 'Աշխատանք և Առօրյա', shortDesc: 'Օրվա պլանավորում։', description: 'Արտադրողականություն։', useCase: 'Sprint-եր։', toolsLogic: 'Notion AI։', prompt: 'Կազմիր առաջնահերթությունների ցանկ [գործերի ցանկ]։', checklist: ['Կա՞ բուֆեր։'] },
        { id: 16, preview: false, title: 'Արտադրանքի և UX մտածողություն', category: 'Աշխատանք և Առօրյա', shortDesc: 'User stories և onboarding։', description: 'Պրոդուկտային որոշումներ։', useCase: 'UX։', toolsLogic: 'Claude։', prompt: 'Գրիր user story-ներ [ֆունկցիայի անունը] համար։', checklist: ['Կա՞ն edge case-եր։'] }
    ];
    const BONUS_PROMPTS = [
        { id: 101, title: 'Landing Page-ի վերնագիր', category: 'Բիզնես և Վաճառք', prompt: 'Առաջարկիր 5 վերնագիր [պրոդուկտի անունը] համար։' },
        { id: 102, title: 'Ժողովի արձանագրություն', category: 'Աշխատանք և Առօրյա', prompt: 'Առանձնացրու որոշումները [ժողովի նշումներ] տեքստից։' }
    ];
    const TOOL_CATEGORIES = ['Բոլորը', 'Տեքստ և Չաթ', 'Վիզուալ և Վիդեո', 'Կոդ և Ավտոմատացում'];
    const AI_TOOLS = [
        { id: 1, preview: true, name: 'ChatGPT', category: 'Տեքստ և Չաթ', tier: 'Freemium', purpose: 'Ունիվերսալ AI օգնական։', bestUse: 'Նամակներ և վերլուծություն։' },
        { id: 2, preview: true, name: 'Claude', category: 'Տեքստ և Չաթ', tier: 'Freemium', purpose: 'Տեքստերի և կոդի մշակում։', bestUse: 'Խմբագրում։' },
        { id: 3, preview: true, name: 'Gemini', category: 'Տեքստ և Չաթ', tier: 'Freemium', purpose: 'Մուլտիմոդալ աշխատանք։', bestUse: 'Փաստաթղթեր։' }
    ];
    const GLOSSARY_CATEGORIES = ['Բոլորը', 'Հիմունքներ', 'Կոդ և Ավտոմատացում'];
    const AI_GLOSSARY = [
        { id: 1, term: 'LLM', category: 'Հիմունքներ', definition: 'Մեծ լեզվական մոդել։', example: 'GPT / Claude / Gemini' }
    ];
    const FAQ_CATEGORIES = ['Բոլորը', 'Հիմունքներ', 'Փաթեթ և վճարում'];
    const AI_FAQ = [
        { id: 1, category: 'Հիմունքներ', question: 'Պարտադի՞ր է կոդ իմանալ։', answer: 'Ոչ։' }
    ];
    const LEGAL_DOCS = {
        terms: { badge: 'Պայմաններ', title: 'Օգտագործման պայմաններ', subtitle: 'Կանոններ։', updated: '2026', sections: [{ heading: '1. Լիցենզիա', body: 'Անձնական կամ թիմային օգտագործում։' }] },
        refund: { badge: 'Վերադարձ', title: 'Վերադարձի քաղաքականություն', subtitle: 'Պայմաններ։', updated: '2026', sections: [{ heading: '1. Հաստատում', body: 'status = paid հաստատումից հետո։' }] },
        privacy: { badge: 'Գաղտնիություն', title: 'Գաղտնիություն', subtitle: 'RLS։', updated: '2026', sections: [{ heading: '1. Տվյալներ', body: 'Supabase Auth։' }] },
        cookies: { badge: 'Cookies', title: 'Cookies', subtitle: 'Տեղային պահոց։', updated: '2026', sections: [{ heading: '1. Բանալիներ', body: 'localStorage։' }] },
        contact: { badge: 'Կապ', title: 'Կապ', subtitle: 'Աջակցություն։', updated: '2026', sections: [{ heading: '1. Էլ․ փոստ', body: 'support@ai360-guide.am' }] }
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
        document.getElementById('toastContainer')?.appendChild(toast);
        requestAnimationFrame(() => toast.classList.replace('toast-leave', 'toast-enter'));
        setTimeout(() => { toast.classList.replace('toast-enter', 'toast-leave'); setTimeout(() => toast.remove(), 300); }, 2600);
    }

    function setAuthNotice(text, type = 'error') {
        const errEl = document.getElementById('authError');
        if (!errEl) return;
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
            openCheckoutBtn.textContent = dbConfirmedPaid ? 'Արդեն հասանելի' : (isPending ? 'Հայտը սպասման մեջ է' : 'Ստանալ ամբողջական հասանելիություն');
        }
        document.getElementById('relockDemoBtn')?.classList.toggle('hidden', !effectiveUnlocked);
        document.getElementById('footerRelockBtn')?.classList.toggle('hidden', !effectiveUnlocked);
        const statusText = document.getElementById('statusText');
        if (statusText) {
            statusText.textContent = !currentUser?.email ? 'Նախադիտում (Demo)' : (effectiveUnlocked ? 'Ամբողջական հասանելիություն ✓' : `Մուտք գործած է • ${currentUser.email}`);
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

    function stopPurchasesPolling() { if (indexPollTimer) { clearInterval(indexPollTimer); indexPollTimer = null; } }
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
            stopPurchasesPolling(); purchaseRecords = []; isUnlocked = false; hasScrolledForPaid = false;
            updateAccessUI(); renderCards(); renderPrompts(); renderTools();
            return;
        }
        const email = currentUser.email.toLowerCase();
        try {
            const { data, error } = await sb.from('purchases').select('id, buyer_name, email, amount, method, status, created_at').or(`user_id.eq.${currentUser.id},email.eq.${email}`).order('created_at', { ascending: false });
            purchaseRecords = (!error && Array.isArray(data)) ? data : [];
            const dbPaid = await verifyPaidPurchaseFromDb(currentUser);
            isUnlocked = dbPaid && hasPaidPurchase();
        } catch (_) { purchaseRecords = []; isUnlocked = false; }
        updateAccountHeaderUI(); updateAccessUI(); renderCards(); renderPrompts(); renderTools();
        if (isUnlocked && !wasUnlocked && !opts.silentToast) showToast('Վճարումը հաստատվեց ✓');
        startPurchasesPolling();
    }

    function renderChips(containerId, categories, activeCat, onSelect) {
        const el = document.getElementById(containerId);
        if (!el) return;
        el.innerHTML = categories.map(cat => `<button type="button" data-cat="${cat}" class="shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${cat === activeCat ? 'bg-charcoal text-white border-charcoal' : 'bg-cardBg text-gray-600 border-borderSubtle hover:border-gold'}">${cat}</button>`).join('');
        el.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => onSelect(btn.getAttribute('data-cat'))));
    }

    function renderCards() {
        const list = DIRECTIONS.filter(d => (activeModuleCat === 'Բոլորը' || d.category === activeModuleCat) && (!searchQuery.trim() || d.title.toLowerCase().includes(searchQuery.trim().toLowerCase())));
        const grid = document.getElementById('cardsGrid');
        if (!grid) return;
        document.getElementById('emptyState')?.classList.toggle('hidden', list.length > 0);
        grid.innerHTML = list.map(d => {
            const locked = !isItemUnlocked(d.preview);
            return `<article data-id="${d.id}" class="module-card card-hover cursor-pointer bg-cardBg border border-borderSubtle rounded-2xl p-5 flex flex-col justify-between ${locked ? 'locked-card' : ''}"><div class="${locked ? 'locked-card-content' : ''}"><div class="flex items-center justify-between gap-2 mb-3"><span class="px-2.5 py-0.5 rounded-full bg-goldSoft text-goldDark text-[11px] font-semibold">${d.category}</span><span class="text-[11px] font-semibold ${locked ? 'text-amber-700' : 'text-emerald-700'}">${locked ? '🔒 Կողպված' : 'Բաց է'}</span></div><h3 class="text-base font-bold text-charcoal mb-2">${d.id}. ${d.title}</h3><p class="text-xs sm:text-sm text-gray-600">${d.shortDesc}</p></div>${locked ? `<div class="locked-overlay"><span class="locked-overlay-pill">🔒 Կողպված է</span></div>` : ''}</article>`;
        }).join('');
        grid.querySelectorAll('.module-card').forEach(card => card.addEventListener('click', () => openModuleModal(Number(card.getAttribute('data-id')))));
    }

    function getAllPrompts() {
        return [...DIRECTIONS.map(d => ({ id: d.id, title: d.title, category: d.category, prompt: d.prompt, preview: d.preview, source: 'Մոդուլ' })), ...BONUS_PROMPTS.map(b => ({ ...b, preview: false, source: 'Բոնուս' }))];
    }

    function renderPrompts() {
        const all = getAllPrompts();
        const list = all.filter(p => (activePromptCat === 'Բոլորը' || (activePromptCat === 'Սիրելիներ' ? favoritePromptIds.has(p.id) : p.category === activePromptCat)) && (!promptSearchQuery.trim() || p.title.toLowerCase().includes(promptSearchQuery.trim().toLowerCase())));
        const grid = document.getElementById('promptsGrid');
        if (!grid) return;
        document.getElementById('promptsEmptyState')?.classList.toggle('hidden', list.length > 0);
        grid.innerHTML = list.map(p => {
            const locked = !isItemUnlocked(p.preview), fav = favoritePromptIds.has(p.id);
            return `<article class="bg-cardBg border border-borderSubtle rounded-2xl p-5 flex flex-col justify-between gap-4 ${locked ? 'locked-card' : ''}"><div class="${locked ? 'locked-card-content' : ''}"><div class="flex justify-between mb-2"><span class="px-2.5 py-0.5 rounded-full bg-goldSoft text-goldDark text-[11px] font-semibold">${p.category}</span><button type="button" data-fav="${p.id}" class="fav-btn text-sm ${fav ? 'text-amber-500' : 'text-gray-400'}">${fav ? '★' : '☆'}</button></div><h3 class="text-base font-bold text-charcoal mb-2">${p.title}</h3><p class="text-xs sm:text-sm text-gray-600 bg-bgMain border border-borderSubtle rounded-xl p-3">${p.prompt}</p></div>${locked ? `<div class="locked-overlay"><span class="locked-overlay-pill">🔒 Կողպված է</span></div>` : ''}</article>`;
        }).join('');
        grid.querySelectorAll('.fav-btn').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); const id = Number(btn.getAttribute('data-fav')); favoritePromptIds.has(id) ? favoritePromptIds.delete(id) : favoritePromptIds.add(id); try { localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify([...favoritePromptIds])); } catch (_) {} renderPrompts(); }));
    }

    function renderTools() {
        const packagePaid = isPackagePurchased();
        const list = AI_TOOLS.filter(t => (activeToolCat === 'Բոլորը' || t.category === activeToolCat) && (!toolSearchQuery.trim() || t.name.toLowerCase().includes(toolSearchQuery.trim().toLowerCase())));
        const grid = document.getElementById('toolsGrid');
        if (!grid) return;
        document.getElementById('toolsEmptyState')?.classList.toggle('hidden', list.length > 0);
        grid.innerHTML = list.map(t => {
            const locked = !packagePaid;
            const statusBadge = packagePaid
                ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Բաց է</span>`
                : `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">🔒 Կողպված</span>`;
            return `<article class="bg-cardBg border border-borderSubtle rounded-2xl p-5 flex flex-col justify-between gap-3 ${locked ? 'locked-card' : ''}"><div class="${locked ? 'locked-card-content' : ''}"><div class="flex justify-between mb-2"><span class="px-2.5 py-0.5 rounded-full bg-goldSoft text-goldDark text-[11px] font-semibold">${t.category}</span>${statusBadge}</div><h3 class="text-lg font-bold text-charcoal mb-1">${t.name}</h3><p class="text-xs sm:text-sm text-gray-600">${t.purpose}</p></div>${locked ? `<div class="locked-overlay"><span class="locked-overlay-pill">🔒 Կողպված է</span></div>` : ''}</article>`;
        }).join('');
    }

    function renderGlossary() {
        const q = glossarySearchQuery.trim().toLowerCase();
        const list = AI_GLOSSARY.filter(g => (activeGlossaryCat === 'Բոլորը' || g.category === activeGlossaryCat) && (!q || g.term.toLowerCase().includes(q)));
        const grid = document.getElementById('glossaryGrid');
        if (grid) grid.innerHTML = list.map(g => `<article class="bg-cardBg border border-borderSubtle rounded-2xl p-5 space-y-2"><h3 class="text-base font-bold text-charcoal">${g.term}</h3><p class="text-xs sm:text-sm text-gray-700">${g.definition}</p></article>`).join('');
    }

    function renderFaq() {
        const q = faqSearchQuery.trim().toLowerCase();
        const list = AI_FAQ.filter(f => (activeFaqCat === 'Բոլորը' || f.category === activeFaqCat) && (!q || f.question.toLowerCase().includes(q)));
        const listEl = document.getElementById('faqList');
        if (listEl) listEl.innerHTML = list.map(f => `<details class="bg-cardBg border border-borderSubtle rounded-2xl p-5"><summary class="cursor-pointer font-bold text-sm text-charcoal">${f.question}</summary><p class="mt-3 text-xs sm:text-sm text-gray-600">${f.answer}</p></details>`).join('');
    }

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

    function switchMainTab(key, push = true) {
        activeMainTab = key;
        document.getElementById('legalPageView')?.classList.add('hidden');
        document.getElementById('guideShell')?.classList.remove('hidden');
        const map = { modules: 'modulesSection', prompts: 'promptsSection', tools: 'toolsSection', glossary: 'glossarySection', faq: 'faqSection' };
        const tabMap = { modules: 'tabModulesBtn', prompts: 'tabPromptsBtn', tools: 'tabToolsBtn', glossary: 'tabGlossaryBtn', faq: 'tabFaqBtn' };
        Object.entries(map).forEach(([k, id]) => document.getElementById(id)?.classList.toggle('hidden', k !== key));
        Object.entries(tabMap).forEach(([k, id]) => {
            const btn = document.getElementById(id);
            if (btn) btn.className = k === key
                ? 'main-tab-btn inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-charcoal text-white shadow-sm transition-all'
                : 'main-tab-btn inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-gray-600 hover:text-charcoal hover:bg-bgMain transition-all';
        });
        normalizeSectionSearchAndFilters();
        if (key === 'prompts') renderPrompts();
        else if (key === 'tools') renderTools();
        else if (key === 'glossary') renderGlossary();
        else if (key === 'faq') renderFaq();
        else renderCards();
        if (push) history.pushState({ view: 'tab', key }, '', `#/${key}`);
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
        document.getElementById('legalSections').innerHTML = doc.sections.map(s => `<article class="bg-cardBg border border-borderSubtle rounded-2xl p-6"><h2 class="text-lg font-bold text-charcoal mb-2">${s.heading}</h2><p class="text-sm text-gray-700">${s.body}</p></article>`).join('');
        if (push) history.pushState({ view: 'legal', docKey }, '', `#/${docKey}`);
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
            document.getElementById('profileNameText').textContent = currentUser.user_metadata?.full_name || currentUser.email.split('@')[0];
            document.getElementById('profileEmailText').textContent = currentUser.email;
            document.getElementById('profileProviderText').textContent = 'Supabase Auth';
            document.getElementById('profilePurchaseStatus').textContent = hasPaidPurchase() ? '✓ Հաստատված է (paid)' : 'Սպասվում է հաստատմանը';
            document.getElementById('purchasesHistoryList').innerHTML = purchaseRecords.length === 0 ? '<div class="text-xs text-gray-500">Գնումներ չկան։</div>' : purchaseRecords.map(r => `<div class="p-3 rounded-xl bg-bgMain border border-borderSubtle text-xs">${r.amount} (${r.status})</div>`).join('');
        } else {
            const reg = mode === 'register';
            document.getElementById('authModalTitle').textContent = reg ? 'Գրանցվել' : 'Մուտք գործել';
            document.getElementById('authNameField')?.classList.toggle('hidden', !reg);
            document.getElementById('authSubmitBtn').textContent = reg ? 'Ստեղծել հաշիվ' : 'Մուտք գործել';
        }
        const m = document.getElementById('authModal'); m?.classList.remove('hidden');
        requestAnimationFrame(() => { document.getElementById('authBackdrop')?.classList.remove('opacity-0'); document.getElementById('authPanel')?.classList.remove('opacity-0', 'translate-y-6'); });
    }
    function closeAuthModal() { document.getElementById('authBackdrop')?.classList.add('opacity-0'); document.getElementById('authPanel')?.classList.add('opacity-0', 'translate-y-6'); setTimeout(() => document.getElementById('authModal')?.classList.add('hidden'), 220); }

    function openResetPasswordModal() {
        isRecoveryFlow = true;
        const m = document.getElementById('resetPasswordModal'); m?.classList.remove('hidden');
        requestAnimationFrame(() => { document.getElementById('resetBackdrop')?.classList.remove('opacity-0'); document.getElementById('resetPanel')?.classList.remove('opacity-0', 'translate-y-6'); });
    }
    function closeResetPasswordModal() { isRecoveryFlow = false; document.getElementById('resetBackdrop')?.classList.add('opacity-0'); document.getElementById('resetPanel')?.classList.add('opacity-0', 'translate-y-6'); setTimeout(() => document.getElementById('resetPasswordModal')?.classList.add('hidden'), 220); }

    async function openCheckoutModal() {
        if (currentUser?.email) {
            document.getElementById('buyerName').value = currentUser.user_metadata?.full_name || currentUser.email.split('@')[0];
            document.getElementById('buyerEmail').value = currentUser.email;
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
        document.getElementById('modalChecklist').innerHTML = d.checklist.map(c => `<li class="text-xs text-gray-700">• ${c}</li>`).join('');
        const vars = [...new Set([...d.prompt.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]))];
        const box = document.getElementById('promptVarsBox'), inputs = document.getElementById('promptVarsInputs');
        if (vars.length > 0) {
            box.classList.remove('hidden');
            inputs.innerHTML = vars.map(v => `<input type="text" data-var="${v}" placeholder="${v}" class="prompt-var-input px-3 py-2 rounded-xl border border-gold/40 bg-cardBg text-xs" />`).join('');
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
    document.getElementById('openCheckoutBtn')?.addEventListener('click', openCheckoutModal);
    document.getElementById('topBuyBtn')?.addEventListener('click', openCheckoutModal);
    document.getElementById('closeCheckoutBtn')?.addEventListener('click', closeCheckoutModal);
    document.getElementById('checkoutBackdrop')?.addEventListener('click', closeCheckoutModal);
    document.getElementById('closeModalBtn')?.addEventListener('click', closeDetailModal);
    document.getElementById('modalBackdrop')?.addEventListener('click', closeDetailModal);
    document.getElementById('copyPromptBtn')?.addEventListener('click', () => { navigator.clipboard?.writeText(document.getElementById('modalPrompt').textContent).catch(() => {}); showToast('Պատճենվեց'); });

    document.getElementById('googleLoginBtn')?.addEventListener('click', async () => {
        if (window.location.protocol === 'file:') { setAuthNotice('Բացիր HTTP սերվերով կամ GitHub Pages-ով։'); return; }
        await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${window.location.pathname}` } });
    });

    const logoutHandler = async () => { stopPurchasesPolling(); await sb.auth.signOut(); closeAuthModal(); };
    document.getElementById('logoutBtn')?.addEventListener('click', logoutHandler);
    document.getElementById('profileLogoutBtn')?.addEventListener('click', logoutHandler);

    document.getElementById('forgotPasswordBtn')?.addEventListener('click', async () => {
        const email = document.getElementById('authEmail').value.trim().toLowerCase();
        if (!email) { setAuthNotice('Մուտքագրիր էլ․ հասցեն։'); return; }
        await sb.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}${window.location.pathname}#/reset-password` });
        setAuthNotice('Նամակն ուղարկվեց։', 'success');
    });

    document.getElementById('authForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('authEmail').value.trim().toLowerCase();
        const password = document.getElementById('authPassword').value;
        const fullName = document.getElementById('authFullName').value.trim();
        const res = authModalViewMode === 'register'
            ? await sb.auth.signUp({ email, password, options: { data: { full_name: fullName } } })
            : await sb.auth.signInWithPassword({ email, password });
        if (res.error) { setAuthNotice(res.error.message); return; }
        closeAuthModal();
    });

    document.getElementById('resetPasswordForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pass = document.getElementById('newPasswordInput').value;
        const confirm = document.getElementById('confirmPasswordInput').value;
        if (pass.length < 6 || pass !== confirm) return;
        const { error } = await sb.auth.updateUser({ password: pass });
        if (!error) closeResetPasswordModal();
    });

    document.getElementById('checkoutForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!currentUser?.email) { document.getElementById('checkoutError').textContent = 'Նախ մուտք գործիր։'; document.getElementById('checkoutError').classList.remove('hidden'); return; }
        const amountLabel = currencyMode === 'AMD' ? '12,900 ֏' : '$29';
        const { error } = await sb.from('purchases').insert({
            user_id: currentUser.id,
            email: currentUser.email.toLowerCase(),
            buyer_name: document.getElementById('buyerName').value.trim(),
            amount: amountLabel,
            method: 'Փոխանցում',
            status: 'pending'
        });
        if (error) { document.getElementById('checkoutError').textContent = error.message; document.getElementById('checkoutError').classList.remove('hidden'); return; }
        closeCheckoutModal();
        window.open(`./payment.html?email=${encodeURIComponent(currentUser.email.toLowerCase())}&amount=${encodeURIComponent(amountLabel)}&method=${encodeURIComponent('Փոխանցում')}`, '_blank', 'noopener');
    });

    const relock = () => { demoRelocked = true; updateAccessUI(); renderCards(); renderPrompts(); renderTools(); };
    document.getElementById('relockDemoBtn')?.addEventListener('click', relock);
    document.getElementById('bannerRelockBtn')?.addEventListener('click', relock);
    document.getElementById('footerRelockBtn')?.addEventListener('click', relock);

    document.getElementById('tabModulesBtn')?.addEventListener('click', () => switchMainTab('modules'));
    document.getElementById('tabPromptsBtn')?.addEventListener('click', () => switchMainTab('prompts'));
    document.getElementById('tabToolsBtn')?.addEventListener('click', () => switchMainTab('tools'));
    document.getElementById('tabGlossaryBtn')?.addEventListener('click', () => switchMainTab('glossary'));
    document.getElementById('tabFaqBtn')?.addEventListener('click', () => switchMainTab('faq'));
    document.querySelector('[data-home-link]')?.addEventListener('click', (e) => { e.preventDefault(); switchMainTab('modules'); });
    document.getElementById('backFromLegalBtn')?.addEventListener('click', () => switchMainTab(activeMainTab || 'modules'));
    document.querySelectorAll('[data-legal-doc]').forEach(link => link.addEventListener('click', (e) => { e.preventDefault(); showLegalPage(link.getAttribute('data-legal-doc')); }));

    document.getElementById('searchInput')?.addEventListener('input', (e) => { searchQuery = e.target.value; renderCards(); });
    document.getElementById('promptsSearchInput')?.addEventListener('input', (e) => { promptSearchQuery = e.target.value; renderPrompts(); });
    document.getElementById('toolsSearchInput')?.addEventListener('input', (e) => { toolSearchQuery = e.target.value; renderTools(); });
    document.getElementById('glossarySearchInput')?.addEventListener('input', (e) => { glossarySearchQuery = e.target.value; renderGlossary(); });
    document.getElementById('faqSearchInput')?.addEventListener('input', (e) => { faqSearchQuery = e.target.value; renderFaq(); });
    document.getElementById('resetModulesBtn')?.addEventListener('click', () => { activeModuleCat = 'Բոլորը'; searchQuery = ''; initFilters(); renderCards(); });

    function initFilters() {
        renderChips('filterContainer', MODULE_CATEGORIES, activeModuleCat, (c) => { activeModuleCat = c; initFilters(); renderCards(); });
        renderChips('promptsFilterContainer', ['Բոլորը', 'Սիրելիներ', ...MODULE_CATEGORIES.slice(1)], activePromptCat, (c) => { activePromptCat = c; initFilters(); renderPrompts(); });
        renderChips('toolsFilterContainer', TOOL_CATEGORIES, activeToolCat, (c) => { activeToolCat = c; initFilters(); renderTools(); });
        renderChips('glossaryFilterContainer', GLOSSARY_CATEGORIES, activeGlossaryCat, (c) => { activeGlossaryCat = c; initFilters(); renderGlossary(); });
        renderChips('faqFilterContainer', FAQ_CATEGORIES, activeFaqCat, (c) => { activeFaqCat = c; initFilters(); renderFaq(); });
        normalizeSectionSearchAndFilters();
    }

    applyTheme(applySavedThemeToDocument());
    updateAccountHeaderUI(); updateCurrencyUI(); updateAccessUI();
    initFilters(); renderCards(); renderPrompts(); renderTools(); renderGlossary(); renderFaq();

    const hadRecoveryParam = hasRecoveryInUrl();
    sb.auth.onAuthStateChange(async (event, session) => {
        await syncSupabaseSession(session);
        if (event === 'PASSWORD_RECOVERY') { closeAuthModal(); openResetPasswordModal(); }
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
