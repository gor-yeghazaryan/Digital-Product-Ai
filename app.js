html {
    scroll-behavior: smooth;
}

body {
    background-color: #FAFAFA;
    color: #1F2023;
    -webkit-font-smoothing: antialiased;
}

.card-hover {
    transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}

.card-hover:hover {
    transform: translateY(-3px);
    border-color: #C8A96B;
    box-shadow: 0 12px 30px -10px rgba(31, 32, 35, 0.08);
}

.modal-backdrop {
    transition: opacity 0.2s ease;
}

.modal-panel {
    transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease;
}

.no-scrollbar::-webkit-scrollbar {
    display: none;
}

.no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
}

.toast-enter,
.toast-leave {
    transition: transform 0.28s ease, opacity 0.28s ease;
}

.toast-enter {
    transform: translateY(0);
    opacity: 1;
}

.toast-leave {
    transform: translateY(16px);
    opacity: 0;
}

.locked-blur {
    filter: blur(5px);
    user-select: none;
    pointer-events: none;
}

.locked-card {
    position: relative;
    overflow: hidden;
}

.locked-card-content {
    filter: blur(5px);
    opacity: 0.35;
    user-select: none;
    pointer-events: none;
}

.locked-overlay {
    position: absolute;
    inset: 0;
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 16px;
    text-align: center;
    background: linear-gradient(180deg, rgba(250, 250, 250, 0.45) 0%, rgba(31, 32, 35, 0.65) 100%);
    backdrop-filter: blur(3px);
    -webkit-backdrop-filter: blur(3px);
}

.locked-overlay-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 9999px;
    font-size: 12px;
    font-weight: 700;
    color: #FFFFFF;
    background: rgba(31, 32, 35, 0.9);
    border: 1px solid rgba(200, 169, 107, 0.7);
}

.main-tab-btn {
    white-space: nowrap;
}

.main-tab-btn.bg-charcoal span[id$="TabCount"],
.main-tab-btn.bg-charcoal span:nth-child(2) {
    background-color: rgba(255, 255, 255, 0.16);
    color: #FFFFFF;
}

#searchInput::placeholder {
    color: #9CA3AF;
}

/* Միասնական դասավորություն բոլոր բաժինների որոնման և ֆիլտրերի համար */
.ai360-toolbar-stack {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: 100%;
    min-width: 0;
}

.ai360-search-row {
    width: 100%;
    min-width: 0;
}

.ai360-search-row input[id$="SearchInput"],
.ai360-search-row #searchInput {
    width: 100%;
    min-width: 0;
}

.ai360-filter-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    min-width: 0;
    overflow-x: visible;
    scrollbar-width: none;
    -ms-overflow-style: none;
}

.ai360-filter-row::-webkit-scrollbar {
    display: none;
}

.ai360-filter-row > button {
    flex: 0 0 auto;
}

/* ================= FULL DARK THEME (COLORS ONLY) ================= */
html.dark-theme,
html.dark-theme body,
html.dark-theme #guideShell,
html.dark-theme #legalPageView,
html.dark-theme main,
html.dark-theme section {
    background-color: #121316 !important;
    color: #F3F4F6 !important;
}

html.dark-theme header,
html.dark-theme nav.sticky {
    background-color: rgba(18, 19, 22, 0.94) !important;
    border-color: #2A2D34 !important;
}

html.dark-theme [class*="bg-white"],
html.dark-theme [class*="bg-cardBg"],
html.dark-theme article,
html.dark-theme details,
html.dark-theme .modal-panel {
    background-color: #1B1D22 !important;
    color: #F3F4F6 !important;
    border-color: #2D3139 !important;
}

html.dark-theme [class*="bg-bgMain"],
html.dark-theme [class*="bg-gray-50"],
html.dark-theme [class*="bg-gray-100"] {
    background-color: #15171B !important;
    color: #F3F4F6 !important;
}

html.dark-theme [class*="text-charcoal"],
html.dark-theme [class*="text-gray-900"],
html.dark-theme [class*="text-gray-800"] {
    color: #F3F4F6 !important;
}

html.dark-theme [class*="text-gray-700"],
html.dark-theme [class*="text-gray-600"] {
    color: #C4CBD4 !important;
}

html.dark-theme [class*="text-gray-500"],
html.dark-theme [class*="text-gray-400"] {
    color: #9CA3AF !important;
}

html.dark-theme [class*="bg-goldSoft"] {
    background-color: rgba(200, 169, 107, 0.16) !important;
}

html.dark-theme input:not([type="checkbox"]):not([type="radio"]),
html.dark-theme textarea,
html.dark-theme select,
html.dark-theme pre {
    background-color: #1B1D22 !important;
    color: #F3F4F6 !important;
    border-color: #2D3139 !important;
}

html.dark-theme [role="tablist"] {
    background-color: #1B1D22 !important;
    border-color: #2D3139 !important;
}

html.dark-theme .main-tab-btn:not(.bg-charcoal) {
    color: #B8BFC9 !important;
}

html.dark-theme .main-tab-btn:not(.bg-charcoal):hover {
    color: #F3F4F6 !important;
    background-color: #23262D !important;
}

html.dark-theme .main-tab-btn:not(.bg-charcoal) span[id$="TabCount"] {
    background-color: #121316 !important;
    color: #B8BFC9 !important;
}

html.dark-theme [class*="bg-emerald-50"] {
    background-color: rgba(16, 185, 129, 0.15) !important;
    border-color: rgba(16, 185, 129, 0.35) !important;
}

html.dark-theme [class*="text-emerald-700"],
html.dark-theme [class*="text-emerald-800"],
html.dark-theme [class*="text-emerald-900"] {
    color: #6EE7B7 !important;
}

html.dark-theme [class*="bg-amber-50"] {
    background-color: rgba(245, 158, 11, 0.15) !important;
    border-color: rgba(245, 158, 11, 0.35) !important;
}

html.dark-theme [class*="text-amber-700"],
html.dark-theme [class*="text-amber-800"] {
    color: #FCD34D !important;
}

html.dark-theme #clearSearchBtn {
    color: #9CA3AF !important;
}

html.dark-theme #clearSearchBtn:hover {
    color: #F3F4F6 !important;
}

html.dark-theme .locked-overlay {
    background: linear-gradient(180deg, rgba(18, 19, 22, 0.45) 0%, rgba(10, 11, 14, 0.78) 100%) !important;
}

html.dark-theme footer {
    background-color: #17191E !important;
    border-color: #2D3139 !important;
}
