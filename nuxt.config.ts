// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  ui: {
    eslint: {
      rules: {
        'no-unknown-classes': 'error',
        'no-conflicting-classes': 'error',
        'no-palette-colors': 'error'
      }
    }
  },

  routeRules: {
    '/': { prerender: true }
  },

  compatibilityDate: '2026-06-30',

  // Server-only: read from NUXT_SUPABASE_URL and NUXT_SUPABASE_KEY (see .env).
  runtimeConfig: {
    supabaseUrl: 'https://rdiqcwbcnmkfxfvmtgtw.supabase.co',
    supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJkaXFjd2Jjbm1rZnhmdm10Z3R3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NTA1MDgsImV4cCI6MjExMjIyNjUwOH0.NZFLZNvuhaJGaM5O8Rm4nEaXn4cYU1Qwuow4n1o-TZ4'
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
