# 1. 프로젝트 폴더 생성 및 이동
npx create-next-app@latest ebook-factory --typescript --tailwind --eslint --app --src-dir false --use-npm --no-git -y
cd ebook-factory

# 2. 필요한 라이브러리 한꺼번에 설치
npm install openai lucide-react @tiptap/react @tiptap/starter-kit @tiptap/extension-placeholder react-to-print lucide-react

# 3. 폴더 구조 생성
mkdir -p app/api/generate
mkdir -p app/project/[id]/writing

# 4. 환경 변수 파일 생성 (OpenAI 키 입력용)
echo "OPENAI_API_KEY=여기에_키를_넣으세요" > .env.local

# 5. 모든 소스 코드 파일 자동 작성 (여기에 제가 짠 모든 코드가 들어갑니다)
cat <<EOF > app/page.tsx
"use client";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Sparkles } from 'lucide-react';

export default function Home() {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleGenerate = async () => {
    if (!topic) return alert("주제를 입력하세요!");
    setLoading(true);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic }),
      });
      const data = await res.json();
      const projectId = crypto.randomUUID();
      localStorage.setItem(\`ebook-\${projectId}\`, JSON.stringify(data));
      router.push(\`/project/\${projectId}/writing\`);
    } catch (e) {
      alert("생성 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50">
      <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center mb-4 shadow-lg">
        <BookOpen className="text-white w-10 h-10" />
      </div>
      <h1 className="text-4xl font-extrabold text-slate-800 mb-2">AI Ebook Factory</h1>
      <p className="text-slate-500 mb-8 text-lg">주제만 입력하면 AI가 전자책을 집필합니다.</p>
      <div className="w-full max-w-lg p-8 bg-white rounded-2xl shadow-xl border border-slate-100">
        <input 
          className="w-full p-4 border-2 border-slate-200 rounded-xl focus:border-blue-500 outline-none transition-all mb-4 text-lg"
          placeholder="예: 성공적인 주식 투자를 위한 7가지 원칙"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <button onClick={handleGenerate} disabled={loading} className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-blue-700 transition-all">
          {loading ? "AI가 책을 쓰는 중..." : "전자책 생성하기"}
        </button>
      </div>
    </div>
  );
}
EOF

cat <<EOF > app/api/generate/route.ts
import { NextResponse } from 'next/server';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(req: Request) {
  const { topic } = await req.json();
  const prompt = \`주제 "\${topic}"에 대한 전자책을 작성해줘. JSON 형식으로 응답해: { "title": "제목", "chapters": [{ "id": "1", "title": "장제목", "content": "상세내용" }] } (5개 장 구성)\`;
  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
  });
  return NextResponse.json(JSON.parse(response.choices[0].message.content!));
}
EOF

cat <<EOF > app/project/[id]/writing/page.tsx
"use client";
import { useState, useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useReactToPrint } from 'react-to-print';
import { Save, Download, FileText, Sparkles } from 'lucide-react';

export default function WritingPage({ params }: { params: { id: string } }) {
  const [ebook, setEbook] = useState<any>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const printRef = useRef(null);

  const editor = useEditor({
    extensions: [StarterKit],
    content: '',
    onUpdate: ({ editor }) => {
      if (!ebook) return;
      const newEbook = { ...ebook };
      newEbook.chapters[activeIdx].content = editor.getHTML();
      setEbook(newEbook);
      localStorage.setItem(\`ebook-\${params.id}\`, JSON.stringify(newEbook));
    },
  });

  useEffect(() => {
    const saved = localStorage.getItem(\`ebook-\${params.id}\`);
    if (saved) {
      const parsed = JSON.parse(saved);
      setEbook(parsed);
      editor?.commands.setContent(parsed.chapters[0].content);
    }
  }, [params.id, editor]);

  const changeChapter = (idx: number) => {
    setActiveIdx(idx);
    editor?.commands.setContent(ebook.chapters[idx].content);
  };

  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: ebook?.title || 'ebook',
  });

  if (!ebook) return <div className="p-10 text-center">Loading...</div>;

  return (
    <div className="flex h-screen bg-slate-50">
      <aside className="w-72 border-r bg-white flex flex-col shadow-sm">
        <div className="p-6 border-b font-bold text-lg flex items-center gap-2"><FileText /> 목차</div>
        <nav className="flex-1 overflow-y-auto p-4 space-y-2">
          {ebook.chapters.map((ch: any, idx: number) => (
            <button key={idx} onClick={() => changeChapter(idx)} className={\`w-full text-left p-3 rounded-lg \${activeIdx === idx ? 'bg-blue-600 text-white' : 'hover:bg-slate-100'}\`}>
              {idx + 1}. {ch.title}
            </button>
          ))}
        </nav>
        <div className="p-4"><button onClick={handlePrint} className="w-full bg-slate-800 text-white p-3 rounded-lg flex items-center justify-center gap-2"><Download size={18}/> PDF 다운로드</button></div>
      </aside>
      <main className="flex-1 flex flex-col">
        <header className="h-16 border-b bg-white flex items-center justify-between px-8 shadow-sm text-slate-700 font-semibold">{ebook.chapters[activeIdx].title}</header>
        <div className="flex-1 overflow-y-auto p-12">
          <div className="max-w-3xl mx-auto bg-white shadow-xl rounded-lg p-16 min-h-[1000px]" ref={printRef}>
            <EditorContent editor={editor} className="prose prose-slate max-w-none outline-none" />
          </div>
        </div>
      </main>
    </div>
  );
}
EOF

# 6. 완료 메시지
echo "✅ 모든 파일 생성이 완료되었습니다!"
echo "👉 'cd ebook-factory' 이동 후 '.env.local' 파일에 OpenAI 키를 넣으세요."
echo "👉 'npm run dev'를 입력해 실행하세요."
// run `node index.js` in the terminal

console.log(`Hello Node.js v${process.versions.node}!`);
