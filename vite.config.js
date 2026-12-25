import react from '@vitejs/plugin-react'
import crypto from 'node:crypto'
import path from 'node:path'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/',
  server: {
    host: '0.0.0.0',
  },
  css: {
    modules: {
      generateScopedName: (name, filename, css) => {
        const componentName = path
          .basename(filename)
          .replace(/\.module\.(css|scss|sass|less|styl|stylus)$/i, '')
          .replace(/-module$/i, '')

        const hash = crypto
          .createHash('sha256')
          .update(`${filename}:${name}:${css}`)
          .digest('hex')
          .slice(0, 4)

        return `${componentName}__${name}--${hash}`
      },
    },
  },
})