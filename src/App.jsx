import { useRef, useState, useMemo } from 'react'
import { jsPDF } from 'jspdf'
import '@fontsource/noto-naskh-arabic/400.css'
import '@fontsource/noto-nastaliq-urdu/400.css'
import DiaryPreview from './components/DiaryPreview'
import { CLASSES, CLASS_SUBJECTS } from './config/subjects'
import { parseHomework } from './lib/parseHomework'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MAX_ROWS = 11
const pad = (n) => String(n).padStart(2, '0')
const toInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export default function App() {
  const [cls, setCls] = useState('3rd')
  const [date, setDate] = useState(toInput(new Date()))
  const [text, setText] = useState('')
  const [rows, setRows] = useState([]) // [{name, text}] - editable after Generate
  const [notice, setNotice] = useState({ extras: [], overflow: [] })
  const [urduFont, setUrduFont] = useState('nastaliq')
  const [fontSize, setFontSize] = useState(15)
  const canvasRef = useRef(null)

  const d = useMemo(() => { const [y, m, dd] = date.split('-').map(Number); return new Date(y, m - 1, dd) }, [date])
  const dayName = DAYS[d.getDay()]
  const dateStr = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`

  const data = useMemo(
    () => ({ cls, dateStr, dayName, rows, urduFont, fontSize }),
    [cls, dateStr, dayName, rows, urduFont, fontSize]
  )

  // Generate fills the editable rows from the pasted text (unknown subjects are added automatically).
  const generate = () => {
    const base = CLASS_SUBJECTS[cls]
    const { map, extras } = parseHomework(text, base)
    const all = [...base, ...extras].map((s) => ({ name: s.name, text: map[s.name] || '' }))
    setRows(all.slice(0, MAX_ROWS))
    setNotice({ extras: extras.map((e) => e.name), overflow: all.slice(MAX_ROWS).map((r) => r.name) })
  }
  const update = (i, patch) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const remove = (i) => setRows((r) => r.filter((_, j) => j !== i))
  const add = () => setRows((r) => (r.length < MAX_ROWS ? [...r, { name: '', text: '' }] : r))

  const fileName = `Diary_Class_${cls}_${dateStr.replaceAll('/', '-')}`
  const png = () => {
    const a = document.createElement('a'); a.download = fileName + '.png'
    a.href = canvasRef.current.toDataURL('image/png'); a.click()
  }
  const pdf = () => {
    const c = canvasRef.current
    const doc = new jsPDF({ orientation: 'portrait', unit: 'px', format: [c.width, c.height], hotfixes: ['px_scaling'] })
    doc.addImage(c.toDataURL('image/png'), 'PNG', 0, 0, c.width, c.height)
    doc.save(fileName + '.pdf')
  }
  const field = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200'
  const label = 'block text-sm font-medium text-slate-700'

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-slate-50 text-slate-800">
      <header className="bg-indigo-700 px-4 py-5 text-white shadow">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-2xl font-bold sm:text-3xl">School Diary Generator</h1>
          <p className="text-sm text-indigo-200">Paste homework, edit if needed, download PNG or PDF.</p>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-5 px-4 py-5">
        <section className="space-y-4 rounded-2xl bg-white p-4 shadow-sm sm:p-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <label className={label + ' col-span-2 sm:col-span-1'}>Class
              <select className={field + ' mt-1'} value={cls} onChange={(e) => setCls(e.target.value)}>
                {CLASSES.map((c) => <option key={c} value={c}>{/^\d/.test(c) ? `Class ${c}` : c}</option>)}
              </select>
            </label>
            <label className={label}>Date
              <input type="date" className={field + ' mt-1'} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </label>
            <div className={label}>Day
              <div className={field + ' mt-1 bg-slate-100'}>{dayName} <span className="text-slate-400">· {dateStr}</span></div>
            </div>
          </div>
          <label className={label}>Homework
            <textarea dir="auto" rows={9} className={field + ' mt-1 min-h-40 leading-relaxed'} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={"Math's: Test in exercise 3.1, 3.2\nEnglish: Test in unit # 5 Q/A.\nاردو: سبق: حج اکبر کا خلاصہ یاد کریں۔"} />
          </label>
          <p className="text-xs text-slate-500">Class subjects: {CLASS_SUBJECTS[cls].map((s) => s.name).join(', ')}. Any other subject you type is added automatically.</p>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
            <label className={label}>Urdu font
              <select className={field + ' mt-1 sm:w-auto'} value={urduFont} onChange={(e) => setUrduFont(e.target.value)}>
                <option value="nastaliq">Nastaliq</option>
                <option value="naskh">Naskh</option>
              </select>
            </label>
            <label className={label}>Text size: {fontSize}px
              <input type="range" min="11" max="20" value={fontSize} onChange={(e) => setFontSize(+e.target.value)} className="mt-3 block w-full accent-indigo-600 sm:w-40" />
            </label>
            <button onClick={generate} className="col-span-2 rounded-xl bg-indigo-600 px-6 py-3 text-base font-semibold text-white shadow hover:bg-indigo-700 active:scale-[.98] sm:col-span-1 sm:ml-auto">Generate Diary</button>
          </div>
          {notice.extras.length > 0 && <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-800">Added automatically: {notice.extras.join(', ')}</p>}
          {notice.overflow.length > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">No empty rows left, not added: {notice.overflow.join(', ')}</p>}
        </section>

        {rows.length > 0 && (
          <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Edit diary</h2>
              <button onClick={add} disabled={rows.length >= MAX_ROWS} className="rounded-lg border border-indigo-200 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-40">+ Add row</button>
            </div>
            <p className="text-xs text-slate-500">Change any subject or homework here; the preview updates instantly.</p>
            <div className="space-y-3">
              {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[170px_1fr_auto]">
                  <input dir="auto" className={field + ' py-2 font-semibold'} placeholder="Subject" value={r.name} onChange={(e) => update(i, { name: e.target.value })} />
                  <button onClick={() => remove(i)} aria-label="Remove row" className="rounded-lg px-3 text-xl text-rose-600 hover:bg-rose-50 sm:order-3">×</button>
                  <textarea dir="auto" rows={2} className={field + ' col-span-2 py-2 sm:col-span-1'} placeholder="Homework" value={r.text} onChange={(e) => update(i, { text: e.target.value })} />
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold">Preview</h2>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={png} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">Download PNG</button>
              <button onClick={pdf} className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700">Download PDF</button>
            </div>
          </div>
          <p className="text-xs text-slate-500 sm:hidden">Swipe sideways to see the full diary.</p>
          <div className="overflow-x-auto">
            <div className="min-w-[680px] sm:min-w-0"><DiaryPreview ref={canvasRef} data={data} /></div>
          </div>
        </section>
      </main>
    </div>
  )
}
