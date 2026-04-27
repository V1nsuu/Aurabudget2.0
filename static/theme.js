'use strict';

(function () {
    const THEME_KEY = 'vget.theme';
    const DEFAULT_THEME = 'dark';

    function normalizeTheme(themeName) {
        return themeName === 'light' ? 'light' : 'dark';
    }

    function applyTheme(themeName) {
        const normalizedTheme = normalizeTheme(themeName);
        const isDark = normalizedTheme === 'dark';

        document.documentElement.classList.toggle('dark', isDark);
        document.documentElement.style.colorScheme = normalizedTheme;

        return isDark;
    }

    function initializeTheme() {
        return applyTheme(sessionStorage.getItem(THEME_KEY) || DEFAULT_THEME);
    }

    function setTheme(themeName) {
        const normalizedTheme = normalizeTheme(themeName);

        sessionStorage.setItem(THEME_KEY, normalizedTheme);
        applyTheme(normalizedTheme);

        return normalizedTheme;
    }

    function toggleTheme() {
        return setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark');
    }

    function resetTheme() {
        return setTheme(DEFAULT_THEME);
    }

    function syncThemeToggle(button, icon, label) {
        const isDark = document.documentElement.classList.contains('dark');

        if (button) {
            button.setAttribute('aria-pressed', String(isDark));
        }

        if (icon) {
            icon.className = isDark ? 'fa fa-sun-o' : 'fa fa-moon-o';
        }

        if (label) {
            label.textContent = isDark ? 'Light' : 'Dark';
        }

        return isDark;
    }

    window.VgetTheme = {
        initializeTheme,
        setTheme,
        toggleTheme,
        resetTheme,
        syncThemeToggle
    };
})();
