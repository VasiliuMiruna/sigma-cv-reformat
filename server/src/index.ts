// // import express from 'express'
// // import multer from 'multer'
// // import mammoth from 'mammoth'
// // import { parseCv } from './parseCV.js'
// // import Docxtemplater from 'docxtemplater'
// // import PizZip from 'pizzip'

// // const app = express()

// // app.get('/api/health', (_req, res) => {
// //   res.json({ status: 'ok' })
// // })
// // const upload = multer({
// //   storage: multer.memoryStorage(),
// //   limits: { fileSize: 15 * 1024 * 1024 },
// // }).fields([
// //   { name: 'cv', maxCount: 1 },
// //   { name: 'template', maxCount: 1 },
// // ])

// // app.post('/api/uploads', (req, res) => {
// //   upload(req, res, async (error) => {
// //     if (error) {
// //       const tooLarge = error instanceof multer.MulterError
// //         && error.code === 'LIMIT_FILE_SIZE'

// //       res.status(tooLarge ? 413 : 400).json({
// //         error: tooLarge ? 'Each file must be 15 MB or smaller.' : 'Upload failed.',
// //       })
// //       return
// //     }

// //     const files = req.files
// //     const cv = files && !Array.isArray(files) ? files.cv?.[0] : undefined
// //     const template = files && !Array.isArray(files) ? files.template?.[0] : undefined

// //     if (!cv || !template) {
// //       res.status(400).json({ error: 'Choose both files.' })
// //       return
// //     }

// //     // res.json({
// //     //   cv: cv.originalname,
// //     //   template: template.originalname,
// //     // })

// //     //checking the format of the current cv file
// //     if (!cv.originalname.toLowerCase().endsWith('.docx')) {
// //     res.status(415).json({ error: 'Choose a Word (.docx) source CV.' })
// //     return
// //     }
    
// //     //checking the format of the template file
// //     if (!template.originalname.toLowerCase().endsWith('.docx')) {
// //       res.status(415).json({ error: 'Choose a Word (.docx) destination template.' })
// //       return
// //     }
    
// //     let placeholderNames: string[]

// //     try {
// //     const document = new Docxtemplater(new PizZip(template.buffer), {
// //     delimiters: { start: '{{', end: '}}' },
// //       })

// //       const matches = document.getFullText().matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)
// //       const names = new Set<string>()

// //       for (const match of matches) {
// //         const name = match[1]
// //         if (name) names.add(name)
// //       }

// //       placeholderNames = [...names]
// //     } catch {
// //       res.status(422).json({ error: 'Could not read the destination Word template.' })
// //       return
// //     }






// //     const { value } = await mammoth.extractRawText({ buffer: cv.buffer })
// //     const text = value.trim()

// //     if (!text) {
// //         res.status(422).json({ error: 'No text was found in the CV.' })
// //         return
// //     }

// //         res.json({
// //             cv: cv.originalname,
// //             template: template.originalname,
// //             text,
// //             sections: parseCv(text),
// //         })
// //         } catch {
// //         res.status(422).json({ error: 'Could not read the CV as a Word document.' })
// //         }
// //     })
// //     })

// // app.listen(3000, 'localhost', () => {
// //   console.log('Server running at http://localhost:3000')
// // })

// import express from 'express'
// import multer from 'multer'
// import mammoth from 'mammoth'
// import Docxtemplater from 'docxtemplater'
// import PizZip from 'pizzip'
// import { parseCv } from './parseCv.js'
// import { readTemplateBlocks, replaceTemplateBlocks } from './readTemplateBlocks.js'

// const app = express()

// app.get('/api/health', (_req, res) => {
//   res.json({ status: 'ok' })
// })

// const upload = multer({
//   storage: multer.memoryStorage(),
//   limits: { fileSize: 15 * 1024 * 1024 },
// }).fields([
//   { name: 'cv', maxCount: 1 },
//   { name: 'template', maxCount: 1 },
// ])

// app.post('/api/uploads', (req, res) => {
//   upload(req, res, async (error) => {
//     if (error) {
//       const tooLarge =
//         error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'

//       res.status(tooLarge ? 413 : 400).json({
//         error: tooLarge ? 'Each file must be 15 MB or smaller.' : 'Upload failed.',
//       })
//       return
//     }

//     const files = req.files
//     const cv = files && !Array.isArray(files) ? files.cv?.[0] : undefined
//     const template = files && !Array.isArray(files) ? files.template?.[0] : undefined

//     if (!cv || !template) {
//       res.status(400).json({ error: 'Choose both files.' })
//       return
//     }

//     if (!cv.originalname.toLowerCase().endsWith('.docx')) {
//       res.status(415).json({ error: 'Choose a Word (.docx) source CV.' })
//       return
//     }

//     if (!template.originalname.toLowerCase().endsWith('.docx')) {
//       res.status(415).json({ error: 'Choose a Word (.docx) destination template.' })
//       return
//     }

//     let placeholderNames: string[]
//     let templateBlocks: ReturnType<typeof readTemplateBlocks> = []

    
//     try {
//       const document = new Docxtemplater(new PizZip(template.buffer), {
//         delimiters: { start: '{{', end: '}}' },
//       })

//       const matches = document.getFullText().matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)
//       const names = new Set<string>()

//       for (const match of matches) {
//         const name = match[1]
//         if (name) names.add(name)
//       }

//       placeholderNames = [...names]
//     } catch {
//       res.status(422).json({ error: 'Could not read the destination Word template.' })
//       return
//     }
//       if (placeholderNames.length === 0) {
//         templateBlocks = readTemplateBlocks(template.buffer)
//       }


//     let text: string

//     try {
//       const { value } = await mammoth.extractRawText({ buffer: cv.buffer })
//       text = value.trim()
//     } catch {
//       res.status(422).json({ error: 'Could not read the CV as a Word document.' })
//       return
//     }

//     if (!text) {
//       res.status(422).json({ error: 'No text was found in the CV.' })
//       return
//     }

//     res.json({
//       cv: cv.originalname,
//       template: template.originalname,
//       text,
//       sections: parseCv(text),
//       placeholderNames,
//       templateBlocks,
//     })
//   })
// })

// app.post('/api/export/word', (req, res) => {
//   upload(req, res, (error) => {
//     if (error) {
//       res.status(400).json({ error: 'Could not upload the template and mapping.' })
//       return
//     }

//     const files = req.files
//     const template = files && !Array.isArray(files) ? files.template?.[0] : undefined

//     if (!template || !template.originalname.toLowerCase().endsWith('.docx')) {
//       res.status(400).json({ error: 'Choose a Word (.docx) destination template.' })
//       return
//     }

//     if (typeof req.body?.values !== 'string') {
//       res.status(400).json({ error: 'The template mapping is missing.' })
//       return
//     }

//     let values: Record<string, string>

//     try {
//       const parsed: unknown = JSON.parse(req.body.values)

//       if (
//         parsed === null ||
//         typeof parsed !== 'object' ||
//         Array.isArray(parsed) ||
//         Object.values(parsed).some((value) => typeof value !== 'string')
//       ) {
//         res.status(400).json({ error: 'Each template field must contain text.' })
//         return
//       }

//       values = parsed as Record<string, string>
//     } catch {
//       res.status(400).json({ error: 'The template mapping is invalid.' })
//       return
//     }

//     try {
//       if (req.body.mode === 'paragraphs') {
//         const file = replaceTemplateBlocks(template.buffer, values)
//         res.attachment('filled-cv.docx').send(file)
//         return
//       }
//       const document = new Docxtemplater(new PizZip(template.buffer), {
//         delimiters: { start: '{{', end: '}}' },
//         linebreaks: true,
//         nullGetter: () => '',
//       })

//       document.render(values)

//       const file = document.getZip().generate({ type: 'nodebuffer' })

//       res.attachment('filled-cv.docx').send(file)
//     } catch {
//       res.status(422).json({ error: 'Could not fill the Word template.' })
//     }
//   })
// })

// app.listen(3000, 'localhost', () => {
//   console.log('Server running at http://localhost:3000')
// })

import express from 'express'
import type { Request, Response, NextFunction } from 'express'
import multer from 'multer'
import mammoth from 'mammoth'
import { parseCv } from './parseCv.js'
import {
  fillSupplierForm,
  isSupplierForm,
  suggestSupplierValues,
  supplierLabels,
} from './supplierForm.js'

const app = express()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
}).fields([
  { name: 'cv', maxCount: 1 },
  { name: 'template', maxCount: 1 },
])

function receiveFiles(req: Request, res: Response, next: NextFunction) {
  upload(req, res, (error) => {
    if (!error) {
      next()
      return
    }

    const tooLarge =
      error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'

    res.status(tooLarge ? 413 : 400).json({
      error: tooLarge
        ? 'Each file must be 15 MB or smaller.'
        : 'Could not receive the uploaded files.',
    })
  })
}

function uploadedFile(req: Request, name: string) {
  return req.files && !Array.isArray(req.files)
    ? req.files[name]?.[0]
    : undefined
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.post('/api/uploads', receiveFiles, async (req, res) => {
  const cv = uploadedFile(req, 'cv')
  const template = uploadedFile(req, 'template')

  if (!cv || !template) {
    res.status(400).json({ error: 'The CV and supplier template are required.' })
    return
  }

  if (!cv.originalname.toLowerCase().endsWith('.docx')) {
    res.status(415).json({ error: 'Choose a Word (.docx) source CV.' })
    return
  }

  if (!template.originalname.toLowerCase().endsWith('.docx')) {
    res.status(415).json({ error: 'The supplier template must be a .docx file.' })
    return
  }

  try {
    if (!isSupplierForm(template.buffer)) {
      res.status(422).json({
        error: 'Could not recognize the Supplier CV Submission template.',
      })
      return
    }
  } catch {
    res.status(422).json({
      error: 'Could not read the Supplier CV Submission template as a Word file.',
    })
    return
  }

  let text: string

  try {
    const { value } = await mammoth.extractRawText({ buffer: cv.buffer })
    text = value.trim()
  } catch {
    res.status(422).json({ error: 'Could not read the CV as a Word document.' })
    return
  }

  if (!text) {
    res.status(422).json({ error: 'No editable text was found in the CV.' })
    return
  }

  try {
    const sections = parseCv(text)

    res.json({
      cv: cv.originalname,
      template: template.originalname,
      text,
      sections,
      supplierForm: true,
      // App.tsx uses this property as its list of review fields.
      placeholderNames: Object.keys(supplierLabels),
      fieldLabels: supplierLabels,
      suggestedValues: suggestSupplierValues(text, sections),
      templateBlocks: [],
    })
  } catch {
    res.status(422).json({ error: 'Could not prepare the candidate fields.' })
  }
})

app.post('/api/export/word', receiveFiles, (req, res) => {
  const template = uploadedFile(req, 'template')

  if (!template || !template.originalname.toLowerCase().endsWith('.docx')) {
    res.status(400).json({ error: 'A Word (.docx) supplier template is required.' })
    return
  }

  if (typeof req.body?.values !== 'string') {
    res.status(400).json({ error: 'The candidate field values are missing.' })
    return
  }

  let values: Record<string, string>

  try {
    const parsed: unknown = JSON.parse(req.body.values)

    if (
      parsed === null ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      Object.values(parsed).some((value) => typeof value !== 'string')
    ) {
      res.status(400).json({ error: 'Each candidate field must contain text.' })
      return
    }

    values = parsed as Record<string, string>
  } catch {
    res.status(400).json({ error: 'The candidate field values are invalid.' })
    return
  }

  try {
    const file = fillSupplierForm(template.buffer, values)
    res.attachment('filled-supplier-cv.docx').send(file)
  } catch {
    res.status(422).json({ error: 'Could not fill the Supplier CV Submission form.' })
  }
})

app.listen(3000, 'localhost', () => {
  console.log('Server running at http://localhost:3000')
})