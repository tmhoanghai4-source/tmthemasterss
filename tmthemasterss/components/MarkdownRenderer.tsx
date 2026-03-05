
import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import mermaid from 'mermaid';
import { 
  BarChart, Bar, LineChart, Line, AreaChart, Area, PieChart, Pie, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell 
} from 'recharts';

mermaid.initialize({
  startOnLoad: true,
  theme: 'dark',
  securityLevel: 'loose',
  fontFamily: 'Inter, sans-serif',
});

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

const customTheme = {
  ...vscDarkPlus,
  'function': {
    color: '#facc15', // Tailwind yellow-400
  },
  'class-name': {
    color: '#34d399', // Tailwind emerald-400
  },
  'keyword': {
    color: '#60a5fa', // Tailwind blue-400
  },
  'string': {
    color: '#fb923c', // Tailwind orange-400
  },
  'comment': {
    color: '#525252', // Neutral-600
    fontStyle: 'italic',
  }
};

declare global {
  interface Window {
    katex: any;
    loadPyodide: any;
  }
}

interface MarkdownRendererProps {
  content: string;
  theme?: 'dark' | 'light';
}

const EXT_MAP: Record<string, string> = {
  python: "py", py: "py", typescript: "ts", ts: "ts",
  javascript: "js", js: "js", html: "html", css: "css",
  rust: "rs", go: "go", java: "java", cpp: "cpp", c: "c",
  sh: "sh", bash: "sh", sql: "sql"
};

const autoGenerateFileName = (language: string, code: string): string => {
  const lang = language.toLowerCase();
  const ext = EXT_MAP[lang] || "txt";
  
  const structuralMatch = code.match(/(?:def|function|class|func|int|void)\s+([a-zA-Z_][a-zA-Z0-9_]*)/);
  if (structuralMatch && structuralMatch[1] && !['main', 'int', 'void'].includes(structuralMatch[1])) {
    return `${structuralMatch[1].replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()}.${ext}`;
  }
  
  if (code.toLowerCase().includes("hello world")) return `hello_world.${ext}`;
  if (lang === 'python' || lang === 'py') return `main.py`;
  if (lang === 'cpp' || lang === 'c') return `main.cpp`;
  return `main.${ext}`;
};

const MathRenderer: React.FC<{ math: string; block?: boolean }> = React.memo(({ math, block }) => {
  const [html, setHtml] = useState<string>('');
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    if (window.katex) {
      try {
        const rendered = window.katex.renderToString(math, { displayMode: !!block, throwOnError: false });
        if (isMounted.current) setHtml(rendered);
      } catch (e) { 
        if (isMounted.current) setHtml(math); 
      }
    }
    return () => { isMounted.current = false; };
  }, [math, block]);

  return (
    <span 
      dangerouslySetInnerHTML={{ __html: html || math }} 
      className={block ? "block w-full text-center" : "inline-block"} 
    />
  );
});

const MermaidDiagram: React.FC<{ chart: string; theme: 'dark' | 'light' }> = React.memo(({ chart, theme }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>('');
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    const render = async () => {
      if (ref.current && chart) {
        try {
          const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;
          const { svg: renderedSvg } = await mermaid.render(id, chart);
          if (isMounted.current) setSvg(renderedSvg);
        } catch (err) {
          console.error('Mermaid render error:', err);
        }
      }
    };
    render();
    return () => { isMounted.current = false; };
  }, [chart, theme]);

  return (
    <div className="my-8 p-6 bg-secondary/40 rounded-3xl border border-border-color flex justify-center overflow-x-auto shadow-2xl">
      <div ref={ref} dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  );
});

const RechartsRenderer: React.FC<{ config: string; theme: 'dark' | 'light' }> = React.memo(({ config, theme }) => {
  const chartData = React.useMemo(() => {
    try {
      return JSON.parse(config);
    } catch (e) {
      return null;
    }
  }, [config]);

  if (!chartData) {
    return <div className="text-red-500 text-xs p-4 bg-red-500/10 rounded-xl border border-red-500/20">Chart Config Error: Invalid JSON</div>;
  }

  const { type, data, xAxis, yAxis, title } = chartData;
  const isDark = theme === 'dark';

  const renderChart = () => {
    switch (type?.toLowerCase()) {
      case 'bar':
        return (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#333" : "#ddd"} />
            <XAxis dataKey={xAxis} stroke={isDark ? "#666" : "#999"} fontSize={10} />
            <YAxis stroke={isDark ? "#666" : "#999"} fontSize={10} />
            <Tooltip contentStyle={{ backgroundColor: isDark ? '#111' : '#fff', border: `1px solid ${isDark ? '#333' : '#ddd'}`, borderRadius: '8px', fontSize: '12px', color: isDark ? '#fff' : '#000' }} />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
            <Bar dataKey={yAxis} fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        );
      case 'line':
        return (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#333" : "#ddd"} />
            <XAxis dataKey={xAxis} stroke={isDark ? "#666" : "#999"} fontSize={10} />
            <YAxis stroke={isDark ? "#666" : "#999"} fontSize={10} />
            <Tooltip contentStyle={{ backgroundColor: isDark ? '#111' : '#fff', border: `1px solid ${isDark ? '#333' : '#ddd'}`, borderRadius: '8px', fontSize: '12px', color: isDark ? '#fff' : '#000' }} />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
            <Line type="monotone" dataKey={yAxis} stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6' }} />
          </LineChart>
        );
      case 'area':
        return (
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#333" : "#ddd"} />
            <XAxis dataKey={xAxis} stroke={isDark ? "#666" : "#999"} fontSize={10} />
            <YAxis stroke={isDark ? "#666" : "#999"} fontSize={10} />
            <Tooltip contentStyle={{ backgroundColor: isDark ? '#111' : '#fff', border: `1px solid ${isDark ? '#333' : '#ddd'}`, borderRadius: '8px', fontSize: '12px', color: isDark ? '#fff' : '#000' }} />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
            <Area type="monotone" dataKey={yAxis} stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} />
          </AreaChart>
        );
      case 'pie':
        return (
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey={yAxis}
              nameKey={xAxis}
            >
              {data.map((entry: any, index: number) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ backgroundColor: isDark ? '#111' : '#fff', border: `1px solid ${isDark ? '#333' : '#ddd'}`, borderRadius: '8px', fontSize: '12px', color: isDark ? '#fff' : '#000' }} />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
          </PieChart>
        );
      default:
        return <div className="text-red-500 text-xs">Unsupported chart type: {type}</div>;
    }
  };

  return (
    <div className="my-8 p-8 bg-secondary/40 rounded-3xl border border-border-color shadow-2xl">
      {title && <h4 className="text-sm font-bold text-text-secondary mb-6 text-center uppercase tracking-widest">{title}</h4>}
      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {renderChart()}
        </ResponsiveContainer>
      </div>
    </div>
  );
});

const CodeBlock: React.FC<{ code: string; language: string; filename: string }> = React.memo(({ code, language, filename }) => {
  const [copied, setCopied] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [isRunning, setIsRunning] = useState(false);

  const copyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const runCode = async () => {
    setIsRunning(true);
    setOutput('');
    setError('');
    const lang = language.toLowerCase();

    try {
      if (lang === 'python' || lang === 'py') {
        if (!pyodideInstance) {
          setOutput('Initializing Master Python VM...');
          pyodideInstance = await window.loadPyodide();
          await pyodideInstance.loadPackage("micropip");
        }
        
        setOutput('Checking dependencies...');
        const micropip = pyodideInstance.pyimport("micropip");
        
        // Auto-detect common packages
        const packagesToInstall = [];
        if (code.includes("pandas")) packagesToInstall.push("pandas");
        if (code.includes("numpy")) packagesToInstall.push("numpy");
        if (code.includes("sklearn") || code.includes("scikit-learn")) packagesToInstall.push("scikit-learn");
        if (code.includes("matplotlib")) packagesToInstall.push("matplotlib");
        if (code.includes("scipy")) packagesToInstall.push("scipy");
        if (code.includes("tqdm")) packagesToInstall.push("tqdm");
        
        if (packagesToInstall.length > 0) {
          setOutput(`Installing packages: ${packagesToInstall.join(', ')}...`);
          for (const pkg of packagesToInstall) {
            await micropip.install(pkg);
          }
        }

        setOutput('Executing code...');
        pyodideInstance.runPython(`
import sys
import io
sys.stdout = io.StringIO()
        `);
        await pyodideInstance.runPythonAsync(code);
        const result = pyodideInstance.runPython("sys.stdout.getvalue()");
        setOutput(result || '(Code executed successfully with no stdout)');
      } else if (lang === 'javascript' || lang === 'js') {
        const logs: string[] = [];
        const originalLog = console.log;
        console.log = (...args) => logs.push(args.map(a => String(a)).join(' '));
        try {
          // Use safe eval context or Function constructor
          new Function(code)();
          setOutput(logs.join('\n') || '(Code executed successfully)');
        } finally {
          console.log = originalLog;
        }
      } else if (lang === 'cpp' || lang === 'c') {
        setError('C++ requires a secure sandbox environment. [Master Cloud Sandbox Connection pending]');
      } else {
        setError(`TheMaster currently only supports local execution for Python and JavaScript. Output for ${language} is restricted.`);
      }
    } catch (err: any) {
      setError(err.message || 'An unknown error occurred during execution.');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="my-8 rounded-2xl overflow-hidden border border-border-color bg-secondary shadow-2xl group transition-all hover:border-neutral-700/60">
      {/* IDE Style Header */}
      <div className="flex items-center justify-between px-5 py-3 bg-tertiary border-b border-border-color">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
             <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
             <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
             <div className="w-2.5 h-2.5 rounded-full bg-green-500/80" />
          </div>
          <div className="h-4 w-[1px] bg-border-color mx-1" />
          <div className="flex items-center gap-2">
            <svg className="w-3.5 h-3.5 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
            <span className="text-[11px] font-bold tracking-tight text-text-secondary font-mono">{filename}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {(['python', 'py', 'javascript', 'js'].includes(language.toLowerCase())) && (
            <button 
              onClick={runCode}
              disabled={isRunning}
              className="group/btn flex items-center gap-2 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-500 hover:text-emerald-400 transition-all bg-emerald-500/5 hover:bg-emerald-500/10 rounded-lg border border-emerald-500/20"
            >
              {isRunning ? (
                <div className="w-2 h-2 rounded-full border border-emerald-500 border-t-transparent animate-spin" />
              ) : (
                <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
              )}
              {isRunning ? 'Running' : 'Run'}
            </button>
          )}
          
          <button 
            onClick={copyCode}
            className="text-[10px] font-black uppercase tracking-widest text-text-secondary hover:text-text-primary transition-colors"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      
      {/* Code Area */}
      <div className="p-0 overflow-x-auto no-scrollbar bg-primary">
        <SyntaxHighlighter
          language={language.toLowerCase()}
          style={customTheme as any}
          customStyle={{
            margin: 0,
            padding: '1.5rem',
            fontSize: '13.5px',
            backgroundColor: 'transparent',
            lineHeight: '1.6',
          }}
          codeTagProps={{
            style: {
              fontFamily: 'inherit',
            }
          }}
        >
          {code}
        </SyntaxHighlighter>
      </div>

      {/* Terminal Output Console */}
      {(output || error) && (
        <div className="p-5 bg-primary border-t border-border-color font-mono text-xs">
          <div className="flex items-center justify-between mb-3 text-text-secondary font-black uppercase tracking-widest text-[9px]">
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${error ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`} />
              Terminal Console
            </div>
            <button onClick={() => { setOutput(''); setError(''); }} className="hover:text-text-primary">Clear</button>
          </div>
          <div className="relative group/term">
            {error ? (
              <div className="text-red-400/90 whitespace-pre-wrap leading-relaxed animate-in fade-in slide-in-from-left-2">
                <span className="text-red-500/50 mr-2">➜</span>{error}
              </div>
            ) : (
              <div className="text-emerald-400/90 whitespace-pre-wrap leading-relaxed animate-in fade-in slide-in-from-left-2">
                <span className="text-emerald-500/50 mr-2">➜</span>{output}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

// Singleton to avoid re-loading Pyodide multiple times
let pyodideInstance: any = null;

const MarkdownRenderer: React.FC<MarkdownRendererProps> = React.memo(({ content, theme = 'dark' }) => {
  if (!content) return null;

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: true,
      theme: theme === 'dark' ? 'dark' : 'default',
      securityLevel: 'loose',
      fontFamily: 'Inter, sans-serif',
    });
  }, [theme]);
  
  const parts = React.useMemo(() => {
    return content.split(/(```[\s\S]*?```|\$\$[\s\S]*?\$\$|\$.*?\$)/g);
  }, [content]);

  return (
    <div className="flex flex-col gap-1">
      {parts.map((part, index) => {
        if (!part) return null;

        // Create a stable key based on content hash or index + prefix
        const partKey = `part-${index}-${part.length}`;

        if (part.startsWith('```')) {
          const blockMatch = part.match(/```(\w+)?\s*(.*)?\n([\s\S]*?)```/);
          if (blockMatch) {
            const lang = blockMatch[1] || 'text';
            const headerName = blockMatch[2]?.trim() || '';
            const codeBody = blockMatch[3].trim();
            
            let metaFilename = '';
            const precedingText = index > 0 ? parts[index - 1] : '';
            const prefixMatch = precedingText.match(/FILENAME:\s*([^\s\n]+)/);
            if (prefixMatch) metaFilename = prefixMatch[1];
            
            const resolvedName = metaFilename || headerName || autoGenerateFileName(lang, codeBody);
            
            if (lang === 'mermaid') {
              return <MermaidDiagram key={partKey} chart={codeBody} theme={theme} />;
            }
            
            if (lang === 'recharts') {
              return <RechartsRenderer key={partKey} config={codeBody} theme={theme} />;
            }

            return <CodeBlock key={partKey} code={codeBody} language={lang} filename={resolvedName} />;
          }
        }
        
        if (part.startsWith('$$') && part.endsWith('$$')) {
          return (
            <div key={partKey} className="my-6 p-6 bg-secondary/20 rounded-3xl border border-border-color overflow-x-auto shadow-inner">
              <MathRenderer math={part.slice(2, -2).trim()} block />
            </div>
          );
        }
        
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          return <MathRenderer key={partKey} math={part.slice(1, -1).trim()} />;
        }
        
        // Use ReactMarkdown for text parts
        const displayMsg = part.replace(/FILENAME:\s*[^\s\n]+/g, '');
        if (!displayMsg.trim() && part.includes('FILENAME:')) return null;

        return (
          <div key={partKey} className="markdown-body text-text-primary leading-relaxed">
            <ReactMarkdown 
              remarkPlugins={[remarkGfm]}
            >
              {displayMsg}
            </ReactMarkdown>
          </div>
        );
      })}
    </div>
  );
});

export default MarkdownRenderer;
