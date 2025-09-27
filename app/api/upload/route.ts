import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { prisma } from '@/lib/prisma'

async function extractTextFromFile(filePath: string, mimetype: string) {
  // Lightweight extraction: for txt return raw text, for pdf try pdf-parse if available,
  // for docx try mammoth. Use runtime require via eval to avoid static resolution at build time.
  if (mimetype === 'text/plain' || filePath.endsWith('.txt') || filePath.endsWith('.md')) {
    return fs.promises.readFile(filePath, 'utf-8')
  }

  try {
    if (filePath.endsWith('.pdf')) {
      try {
        // @ts-ignore - runtime require to avoid bundler static resolution
        const req: any = eval('require')
        const pdf = req('pdf-parse')
        const data = await fs.promises.readFile(filePath)
        const res = await pdf.default(data)
        return res.text
      } catch (err) {
        console.warn('[v0] pdf-parse not available at runtime:', err)
      }
    }

    if (filePath.endsWith('.docx')) {
      try {
        // @ts-ignore - runtime require to avoid bundler static resolution
        const req: any = eval('require')
        const mammoth = req('mammoth')
        // mammoth accepts { path }
        const res = await mammoth.extractRawText({ path: filePath })
        return res.value
      } catch (err) {
        console.warn('[v0] mammoth not available at runtime:', err)
      }
    }
  } catch (err) {
    console.warn('[v0] Text extraction failed:', err)
  }

  // fallback: return empty string
  return ''
}

export async function POST(req: Request) {
  try {
    // Use web formData API from Request (available in Next app routes)
    const formData = await req.formData()
    // sessionId may be sent as a field
    const sessionIdField = formData.get('sessionId')
    const sessionId = typeof sessionIdField === 'string' ? sessionIdField : null

    const savedFiles: any[] = []
    const uploadDir = path.join(process.cwd(), 'uploads')
    try {
      await fs.promises.mkdir(uploadDir, { recursive: true })
    } catch (err) {
      console.warn('[v0] failed to ensure uploads directory', err)
    }

    // formData.getAll('file') - handle multiple files
    const entries = formData.getAll('file')
    for (const entry of entries) {
      if (!entry) continue

      // entry is a File (Web File) with .name and .arrayBuffer()
      // @ts-ignore
      const file: any = entry
      const filename = file.name || `upload_${Date.now()}`
      const safeName = `${Date.now()}_${filename.replace(/[^a-zA-Z0-9_.-]/g, '_')}`
      const outPath = path.join(process.cwd(), 'uploads', safeName)

      // write file to disk
      const buffer = Buffer.from(await file.arrayBuffer())
      await fs.promises.writeFile(outPath, buffer)

      // extract text if possible
      const content = await extractTextFromFile(outPath, file.type || '')

      // save DB record (best-effort). If DB write fails, include fallback metadata.
      try {
        const created = await (prisma as any).file.create({ data: {
          name: filename,
          filename: safeName,
          mimetype: file.type || 'application/octet-stream',
          size: buffer.length,
          content: content || null,
          sessionId: sessionId || '',
        } })
        savedFiles.push(created)
      } catch (dbErr) {
        console.error('[v0] prisma save failed for file', filename, dbErr)
        savedFiles.push({ id: null, name: filename, filename: safeName, mimetype: file.type, size: buffer.length, content: content || null, sessionId: sessionId || '', _dbError: String(dbErr) })
      }
    }

    return NextResponse.json({ files: savedFiles })
  } catch (err) {
    console.error('[v0] upload error', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
