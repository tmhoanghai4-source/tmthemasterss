
import React, { useState, useRef, useEffect } from 'react';
import { AIMode, Language, Message, Attachment, GroundingSource, Chat, Folder } from './types';
import { UI_TRANSLATIONS } from './constants';
import { sendMessageStream, translateMessage, clearChatMemory } from './geminiService';
import MarkdownRenderer from './components/MarkdownRenderer';

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [mode, setMode] = useState<AIMode>(AIMode.CHAT);
  const [language, setLanguage] = useState<Language>(Language.VIETNAMESE); 
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isModeMenuOpen, setIsModeMenuOpen] = useState(false);
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isPromptBuilderActive, setIsPromptBuilderActive] = useState(false);
  const [isEcoMode, setIsEcoMode] = useState(false);
  const [rpd, setRpd] = useState<{ count30: number; count25: number; lastReset: string }>(() => {
    const saved = localStorage.getItem('tm_rpd_v3');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const today = new Date().toLocaleDateString();
        if (parsed.lastReset === today) return parsed;
      } catch (e) { console.error(e); }
    }
    return { count30: 0, count25: 0, lastReset: new Date().toLocaleDateString() };
  });
  const [rpm, setRpm] = useState<{ count30: number; count25: number; lastMinute: number }>(() => {
    const saved = localStorage.getItem('tm_rpm_v3');
    const currentMinute = Math.floor(Date.now() / 60000);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.lastMinute === currentMinute) return parsed;
      } catch (e) { console.error(e); }
    }
    return { count30: 0, count25: 0, lastMinute: currentMinute };
  });
  const [tpd, setTpd] = useState<{ count: number; lastReset: string }>(() => {
    const saved = localStorage.getItem('tm_tpd_v3');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const today = new Date().toLocaleDateString();
        if (parsed.lastReset === today) return parsed;
      } catch (e) { console.error(e); }
    }
    return { count: 0, lastReset: new Date().toLocaleDateString() };
  });
  const [tpm, setTpm] = useState<{ count: number; lastMinute: number }>(() => {
    const saved = localStorage.getItem('tm_tpm_v3');
    const currentMinute = Math.floor(Date.now() / 60000);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.lastMinute === currentMinute) return parsed;
      } catch (e) { console.error(e); }
    }
    return { count: 0, lastMinute: currentMinute };
  });
  const [promptBuilder, setPromptBuilder] = useState({
    role: '',
    context: '',
    task: '',
    constraints: '',
    format: ''
  });
  
  const [isIntroActive, setIsIntroActive] = useState(true);
  const [introText, setIntroText] = useState('');
  const [isUpdatesModalOpen, setIsUpdatesModalOpen] = useState(false);
  const [votes, setVotes] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem('tm_votes_v2');
    return saved ? JSON.parse(saved) : {};
  });

  const [chats, setChats] = useState<Chat[]>([]);
  const [folders, setFolders] = useState<Folder[]>(() => {
    const saved = localStorage.getItem('tm_folders_v2');
    return saved ? JSON.parse(saved) : [
      { id: 'work', name: 'Công việc', color: '#3b82f6' },
      { id: 'study', name: 'Học tập', color: '#10b981' },
      { id: 'personal', name: 'Cá nhân', color: '#f59e0b' }
    ];
  });
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const t = UI_TRANSLATIONS[language];

  useEffect(() => {
    const fullText = "TheMaster";
    let i = 0;
    const interval = setInterval(() => {
      setIntroText(fullText.slice(0, i + 1));
      i++;
      if (i >= fullText.length) {
        clearInterval(interval);
        setTimeout(() => setIsIntroActive(false), 800);
      }
    }, 80);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    localStorage.setItem('tm_votes_v2', JSON.stringify(votes));
  }, [votes]);

  useEffect(() => {
    localStorage.setItem('tm_rpd_v3', JSON.stringify(rpd));
  }, [rpd]);

  useEffect(() => {
    localStorage.setItem('tm_rpm_v3', JSON.stringify(rpm));
  }, [rpm]);

  useEffect(() => {
    localStorage.setItem('tm_tpd_v3', JSON.stringify(tpd));
  }, [tpd]);

  useEffect(() => {
    localStorage.setItem('tm_tpm_v3', JSON.stringify(tpm));
  }, [tpm]);

  useEffect(() => {
    localStorage.setItem('tm_folders_v2', JSON.stringify(folders));
  }, [folders]);

  useEffect(() => {
    localStorage.setItem('tm_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Countdown Timer Effect
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setMessages(prev => {
        let changed = false;
        const newMessages = prev.map(msg => {
          if (msg.countdownEnd && msg.countdownEnd > now) {
            const secondsLeft = Math.ceil((msg.countdownEnd - now) / 1000);
            const hours = Math.floor(secondsLeft / 3600);
            const minutes = Math.floor((secondsLeft % 3600) / 60);
            const seconds = secondsLeft % 60;
            
            let timeStr = '';
            if (hours > 0) timeStr = `${hours} giờ ${minutes} phút`;
            else if (minutes > 0) timeStr = `${minutes} phút ${seconds} giây`;
            else timeStr = `${seconds} giây`;

            const newContent = msg.content.replace(/vui lòng chờ ".*?"/gi, `vui lòng chờ "${timeStr}"`);
            if (newContent !== msg.content) {
              changed = true;
              return { ...msg, content: newContent };
            }
          }
          return msg;
        });
        return changed ? newMessages : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (activeChatId && messages.length > 0) {
      setChats(prev => prev.map(c => {
        if (c.id === activeChatId) {
          const firstUserMsg = messages.find(m => m.role === 'user');
          const title = (c.title === 'Cuộc trò chuyện mới' || !c.title) && firstUserMsg
            ? firstUserMsg.content.slice(0, 30) + (firstUserMsg.content.length > 30 ? '...' : '')
            : c.title;
          return { ...c, messages, title, lastTimestamp: Date.now() };
        }
        return c;
      }));
    }
  }, [messages, activeChatId]);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input]);

  const handleLanguageChange = async (newLang: Language) => {
    setLanguage(newLang);
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.role === 'assistant' && !isThinking) {
      setIsThinking(true);
      try {
        const translatedContent = await translateMessage(lastMessage.content, newLang);
        setMessages(prev => prev.map(m => 
          m.id === lastMessage.id ? { ...m, content: translatedContent } : m
        ));
      } catch (err) {
        console.error("Trans error");
      } finally {
        setIsThinking(false);
      }
    }
  };

  const evaluateMathLocally = (expr: string): string | null => {
    const cleanExpr = expr.toLowerCase().trim();
    
    // 1. Local Time/Date Handling
    if (cleanExpr.includes('mấy giờ') || cleanExpr.includes('giờ hiện tại')) {
      return new Date().toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    }
    if (cleanExpr.includes('ngày mấy') || cleanExpr.includes('hôm nay là ngày')) {
      return new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    }

    // 2. Enhanced Math Evaluation
    // Support basic operators and common Math functions
    const mathRegex = /^[0-9+\-*/().\s,^]|(sin|cos|tan|sqrt|log|pow|pi|e)+$/;
    if (!mathRegex.test(cleanExpr)) return null;
    
    // Check if it's likely a math expression (contains numbers and operators/functions)
    if (!/[0-9]/.test(cleanExpr) || (!/[+\-*/^()]/.test(cleanExpr) && !/(sin|cos|tan|sqrt|log|pow|pi|e)/.test(cleanExpr))) return null;

    try {
      // Prepare expression for JS Math object
      let jsExpr = cleanExpr
        .replace(/pi/g, 'Math.PI')
        .replace(/e/g, 'Math.E')
        .replace(/sin\(/g, 'Math.sin(')
        .replace(/cos\(/g, 'Math.cos(')
        .replace(/tan\(/g, 'Math.tan(')
        .replace(/sqrt\(/g, 'Math.sqrt(')
        .replace(/log\(/g, 'Math.log(')
        .replace(/pow\(/g, 'Math.pow(')
        .replace(/\^/g, '**');

      const result = new Function(`return ${jsExpr}`)();
      if (typeof result === 'number' && isFinite(result)) {
        return result.toLocaleString('vi-VN');
      }
    } catch (e) {
      return null;
    }
    return null;
  };

  const activeChat = chats.find(c => c.id === activeChatId);
  const currentMessages = activeChat ? activeChat.messages : messages;

  const createNewChat = (folderId?: string) => {
    const newChat: Chat = {
      id: Date.now().toString(),
      title: 'Cuộc trò chuyện mới',
      messages: [],
      folderId,
      mode,
      language,
      lastTimestamp: Date.now()
    };
    setChats(prev => [newChat, ...prev]);
    setActiveChatId(newChat.id);
    setMessages([]);
    clearChatMemory();
  };

  const selectChat = (chatId: string) => {
    const chat = chats.find(c => c.id === chatId);
    if (chat) {
      setActiveChatId(chatId);
      setMessages(chat.messages);
      setMode(chat.mode);
      setLanguage(chat.language);
      // Rebuild memory from history
      clearChatMemory();
      // In a real app we'd push all messages to brain, but ShadowBrain is simple
    }
  };

  const deleteChat = (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setChats(prev => prev.filter(c => c.id !== chatId));
    if (activeChatId === chatId) {
      setActiveChatId(null);
      setMessages([]);
    }
  };

  const moveChatToFolder = (chatId: string, folderId: string | undefined) => {
    setChats(prev => prev.map(c => c.id === chatId ? { ...c, folderId } : c));
  };

  const renameChat = (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const chat = chats.find(c => c.id === chatId);
    const newTitle = prompt("Đổi tên cuộc trò chuyện:", chat?.title);
    if (newTitle) {
      setChats(prev => prev.map(c => c.id === chatId ? { ...c, title: newTitle } : c));
    }
  };

  const renameFolder = (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const folder = folders.find(f => f.id === folderId);
    const newName = prompt("Đổi tên thư mục:", folder?.name);
    if (newName) {
      setFolders(prev => prev.map(f => f.id === folderId ? { ...f, name: newName } : f));
    }
  };

  const createFolder = (name: string) => {
    const newFolder: Folder = {
      id: Date.now().toString(),
      name,
      color: `#${Math.floor(Math.random()*16777215).toString(16)}`
    };
    setFolders(prev => [...prev, newFolder]);
  };

  const deleteFolder = (folderId: string) => {
    setFolders(prev => prev.filter(f => f.id !== folderId));
    setChats(prev => prev.map(c => c.folderId === folderId ? { ...c, folderId: undefined } : c));
  };

  const handleSend = async () => {
    const trimmedInput = input.trim();
    if (!trimmedInput || isThinking) return;

    const now = Date.now();
    const currentMinute = Math.floor(now / 60000);
    
    // Reset RPM if minute changed
    if (rpm.lastMinute !== currentMinute) {
      setRpm({ count30: 0, count25: 0, lastMinute: currentMinute });
    }

    const selectedModel = 'gemini-3-flash-preview';

    // Check Gemini 3.1 Flash Lite Limits (15 RPM, 1500 RPD)
    if (rpd.count30 >= 1500 || (rpm.lastMinute === currentMinute && rpm.count30 >= 15)) {
      const tomorrow = new Date();
      tomorrow.setHours(24, 0, 0, 0);
      const diffMs = tomorrow.getTime() - now;
      const countdownEnd = now + (rpd.count30 >= 1500 ? diffMs : 60000 - (now % 60000));
      
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: `⚠️ **Cảnh báo hệ thống: Server đang bị quá tải**\n\nToàn bộ tài nguyên đã tạm thời hết hạn. Vui lòng chờ "..." để hệ thống bình thường trở lại.`,
        timestamp: Date.now(),
        countdownEnd
      }]);
      return;
    }

    let currentChatId = activeChatId;
    if (!currentChatId) {
      const newChat: Chat = {
        id: Date.now().toString(),
        title: trimmedInput.slice(0, 30) + (trimmedInput.length > 30 ? '...' : ''),
        messages: [],
        mode,
        language,
        lastTimestamp: Date.now()
      };
      setChats(prev => [newChat, ...prev]);
      setActiveChatId(newChat.id);
      currentChatId = newChat.id;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmedInput,
      attachments: attachments.length > 0 ? [...attachments] : undefined,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setAttachments([]);

    // Local Math Calculation Check
    const localResult = evaluateMathLocally(trimmedInput);
    if (localResult && attachments.length === 0) {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `🔢 **Kết quả tính toán:** ${localResult}`,
        timestamp: Date.now()
      }]);
      return;
    }

    setIsThinking(true);
    const controller = new AbortController();
    setAbortController(controller);

    // Immediate Counter Update (Estimate tokens: 1 word ~ 1.3 tokens)
    const estimatedTokens = Math.ceil(trimmedInput.split(/\s+/).length * 1.3) + 500; // +500 for system prompt/history

    setRpd(prev => ({ ...prev, count30: prev.count30 + 1 }));
    setRpm(prev => ({ 
      ...prev, 
      count30: prev.lastMinute === currentMinute ? prev.count30 + 1 : 1, 
      lastMinute: currentMinute 
    }));

    setTpd(prev => ({ ...prev, count: prev.count + estimatedTokens }));
    setTpm(prev => ({ 
      count: prev.lastMinute === currentMinute ? prev.count + estimatedTokens : estimatedTokens, 
      lastMinute: currentMinute 
    }));

    let assistantContent = '';
    let currentSources: GroundingSource[] = [];
    const assistantId = (Date.now() + 1).toString();

    try {
      const stream = sendMessageStream(trimmedInput, messages, mode, language, attachments, controller.signal, isEcoMode, selectedModel);
      
      setMessages(prev => [...prev, {
        id: assistantId,
        role: 'assistant',
        content: '',
        thought: '',
        timestamp: Date.now()
      }]);

      let assistantThought = '';
      for await (const chunk of stream) {
        const c = chunk as any;
        assistantContent += c.text;
        assistantThought += c.thought || '';
        
        if (c.sources && c.sources.length > 0) {
          currentSources = [...currentSources, ...c.sources];
          // Deduplicate
          currentSources = Array.from(new Map(currentSources.map(item => [item.uri, item])).values());
        }

        setMessages(prev => prev.map(m => 
          m.id === assistantId ? { ...m, content: assistantContent, thought: assistantThought, groundingSources: currentSources } : m
        ));
      }
    } catch (err: any) {
      console.error(err);
      let errorMessage = `⚠️ **Lỗi kết nối hệ thống**`;
      
      if (err.message?.includes('429') || err.toString().includes('429')) {
        errorMessage = `⚠️ **Hệ thống đang quá tải**

**Hành động:** Vui lòng chờ khoảng 30-60 giây trước khi thử lại.`;
        
        // Force sync local counters to show limit reached
        setRpm(prev => ({ ...prev, count30: 15, lastMinute: currentMinute })); 
      }

      setMessages(prev => prev.map(m => 
        m.id === assistantId ? { ...m, content: errorMessage } : m
      ));
    } finally {
      setIsThinking(false);
      setAbortController(null);
    }
  };

  const handleStop = () => {
    if (abortController) {
      abortController.abort();
      setIsThinking(false);
      setAbortController(null);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      const newAttachment: Attachment = {
        name: file.name,
        type: file.type.startsWith('image/') ? 'image' : 'file',
        mimeType: file.type,
        data: base64
      };
      setAttachments(prev => [...prev, newAttachment]);
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            const base64 = result.split(',')[1];
            const newAttachment: Attachment = {
              name: `pasted-image-${Date.now()}.png`,
              type: 'image',
              mimeType: file.type,
              data: base64
            };
            setAttachments(prev => [...prev, newAttachment]);
          };
          reader.readAsDataURL(file);
        }
      }
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    // Optional: Add a toast or temporary "Copied!" state
  };

  const handleVote = (id: string) => {
    setVotes(prev => ({
      ...prev,
      [id]: (prev[id] || 0) + 1
    }));
  };

  const UPCOMING_UPDATES = [
    { id: 'voice', title: 'TheMaster Voice', desc: 'Giao tiếp bằng giọng nói tự nhiên' },
    { id: 'vision', title: 'TheMaster Vision', desc: 'Phân tích hình ảnh và video thời gian thực' },
    { id: 'workspace', title: 'TheMaster Workspace', desc: 'Không gian làm việc nhóm trực tuyến' },
    { id: 'memory', title: 'TheMaster Memory', desc: 'Hệ thống ghi nhớ ngữ cảnh dài hạn' },
    { id: 'plugins', title: 'TheMaster Plugins', desc: 'Kết nối với các ứng dụng bên thứ ba' },
    { id: 'code_interpreter', title: 'TheMaster Code', desc: 'Thực thi mã Python trực tiếp' },
    { id: 'search_plus', title: 'TheMaster Search+', desc: 'Tìm kiếm web đa nguồn nâng cao' },
    { id: 'mobile_app', title: 'TheMaster Mobile', desc: 'Ứng dụng di động iOS/Android' }
  ];

  const handlePromptBuilderSend = () => {
    const { role, context, task, constraints, format } = promptBuilder;
    if (!task.trim()) return;

    const structuredPrompt = `
[ROLE]: ${role || 'AI Assistant'}
[CONTEXT]: ${context || 'General conversation'}
[TASK]: ${task}
[CONSTRAINTS]: ${constraints || 'None'}
[FORMAT]: ${format || 'Standard response'}
`.trim();

    setInput(structuredPrompt);
    setIsPromptBuilderActive(false);
    // Clear fields after generating
    setPromptBuilder({ role: '', context: '', task: '', constraints: '', format: '' });
  };

  if (isIntroActive) {
    return (
      <div className="fixed inset-0 z-50 bg-primary flex flex-col items-center justify-center">
        <div className="relative w-28 h-28 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-[2.5rem] flex items-center justify-center text-4xl font-black text-white shadow-[0_0_60px_rgba(37,99,235,0.4)] animate-pulse">
          TM
        </div>
        <div className="mt-8 text-3xl font-black tracking-tighter text-text-primary font-mono uppercase">
          {introText}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex h-screen bg-primary text-text-primary overflow-hidden font-sans transition-colors duration-300`}>
      <aside className={`
        fixed lg:static z-40 h-full bg-secondary border-r border-border-color transition-all duration-500
        ${isSidebarOpen ? 'w-72 opacity-100' : 'w-0 opacity-0 -translate-x-full lg:translate-x-0 lg:w-0 overflow-hidden'}
      `}>
        <div className="flex flex-col h-full p-6">
          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-xs font-black text-white shadow-lg">TM</div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">TheMaster</h1>
            </div>
            <button onClick={() => setIsSidebarOpen(false)} className="p-2 hover:bg-tertiary rounded-lg transition-colors">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>

          <button 
            onClick={() => createNewChat()}
            disabled={isThinking}
            className="flex items-center gap-3 w-full p-4 mb-8 bg-blue-600 hover:bg-blue-500 border border-blue-500/20 rounded-2xl text-sm font-black text-white transition-all group shadow-lg shadow-blue-600/20 disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            {t.newChat}
          </button>

          <div className="flex-1 overflow-y-auto no-scrollbar space-y-6">
            {/* Folders Section */}
            <div className="p-3 rounded-2xl border border-border-color bg-secondary/10">
              <div className="flex items-center justify-between px-1 mb-3">
                <p className="text-[10px] uppercase tracking-[0.2em] text-text-secondary font-black">Workspaces</p>
                <button onClick={() => {
                  const name = prompt("Tên folder mới:");
                  if (name) createFolder(name);
                }} className="p-1 hover:bg-tertiary rounded text-text-secondary hover:text-text-primary">
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                </button>
              </div>
              
              <div className="space-y-1">
                {folders.map(folder => (
                  <div key={folder.id} className="group">
                    <div 
                      onClick={() => {
                        // Toggle folder expansion logic could go here
                      }}
                      className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-tertiary transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: folder.color }} />
                        <span className="text-xs font-bold text-text-secondary group-hover:text-text-primary">{folder.name}</span>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={(e) => renameFolder(folder.id, e)} className="p-1 hover:bg-tertiary rounded text-text-secondary">
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); deleteFolder(folder.id); }} className="p-1 hover:bg-tertiary rounded text-text-secondary">
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                      </div>
                    </div>
                    <div className="ml-6 mt-1 space-y-1">
                      {chats.filter(c => c.folderId === folder.id).map(chat => (
                        <div 
                          key={chat.id}
                          onClick={() => selectChat(chat.id)}
                          className={`group/chat flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${activeChatId === chat.id ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20' : 'text-text-secondary hover:bg-tertiary hover:text-text-primary'}`}
                        >
                          <span className="truncate max-w-[120px]">{chat.title}</span>
                          <div className="flex items-center gap-1 opacity-0 group-hover/chat:opacity-100 transition-opacity">
                            <button onClick={(e) => renameChat(chat.id, e)} className="p-1 hover:bg-tertiary rounded">
                              <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </button>
                            <button onClick={(e) => deleteChat(chat.id, e)} className="p-1 hover:bg-tertiary rounded">
                              <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Uncategorized Chats */}
            <div className="p-3 rounded-2xl border border-border-color bg-secondary/10">
              <p className="px-1 mb-3 text-[10px] uppercase tracking-[0.2em] text-text-secondary font-black">Recent Chats</p>
              <div className="space-y-1">
                {chats.filter(c => !c.folderId).map(chat => (
                  <div 
                    key={chat.id}
                    onClick={() => selectChat(chat.id)}
                    className={`group flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer ${activeChatId === chat.id ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20' : 'text-text-secondary hover:bg-tertiary hover:text-text-primary'}`}
                  >
                    <div className="flex items-center gap-3 truncate">
                      <svg className="w-4 h-4 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                      <span className="truncate">{chat.title}</span>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={(e) => renameChat(chat.id, e)} className="p-1 hover:bg-tertiary rounded text-text-secondary">
                        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                      </button>
                      <button onClick={(e) => deleteChat(chat.id, e)} className="p-1 hover:bg-tertiary rounded text-text-secondary">
                        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

            <div className="mt-8 pt-6 border-t border-border-color">
              <button 
                onClick={() => setIsUpdatesModalOpen(true)}
                className="w-full p-4 rounded-2xl bg-gradient-to-br from-emerald-600/10 to-teal-600/10 border border-emerald-500/20 flex items-center justify-between group hover:from-emerald-600/20 hover:to-teal-600/20 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-500">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path></svg>
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Lộ trình</p>
                    <p className="text-[9px] text-text-secondary">Dự kiến cập nhật</p>
                  </div>
                </div>
                <svg className="w-4 h-4 text-text-secondary group-hover:translate-x-1 transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
              </button>
            </div>

            <div className="mt-auto pt-6 border-t border-border-color">
              <div className="flex items-center gap-4 p-3 rounded-2xl hover:bg-tertiary transition-all cursor-default group">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center text-xs font-black text-white shadow-xl group-hover:scale-110 transition-transform">TM</div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-bold truncate text-text-primary">TheMaster Core</p>
                <p className="text-[11px] text-text-secondary truncate font-medium uppercase tracking-widest">TM v2.0 - v2.D</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col relative min-w-0 bg-primary">
        <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between p-4 lg:p-6 bg-transparent">
          <div className="flex items-center gap-4">
            {!isSidebarOpen && (
              <button 
                onClick={() => setIsSidebarOpen(true)} 
                className="p-2.5 hover:bg-tertiary rounded-xl transition-all border border-border-color bg-primary/50 backdrop-blur-md"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
              </button>
            )}
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2.5 hover:bg-tertiary rounded-xl transition-all border border-border-color bg-primary/50 backdrop-blur-md text-text-secondary hover:text-text-primary"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
              ) : (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
              )}
            </button>

            <select 
              value={language} 
              onChange={(e) => handleLanguageChange(e.target.value as Language)}
              className="bg-secondary/40 backdrop-blur-md px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest text-text-secondary border border-border-color focus:ring-0 focus:outline-none cursor-pointer hover:text-text-primary transition-colors"
            >
              {Object.values(Language).map(l => (
                <option key={l} value={l} className="bg-secondary">{l}</option>
              ))}
            </select>
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 lg:p-10 space-y-12 scroll-smooth no-scrollbar pt-24">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-8 duration-1000 opacity-60">
              <div className="relative group">
                <div className="absolute -inset-2 bg-gradient-to-r from-blue-600 to-emerald-600 rounded-[2.5rem] blur-2xl opacity-20 group-hover:opacity-40 transition duration-1000"></div>
                <div className="relative w-24 h-24 rounded-[2.5rem] bg-secondary border border-border-color flex items-center justify-center shadow-2xl">
                  <div className="w-10 h-10 rounded-full bg-blue-500 animate-pulse font-black text-white flex items-center justify-center text-[10px]">TM</div>
                </div>
              </div>
              <div className="space-y-4">
                <h2 className="text-4xl font-black tracking-tight text-text-primary uppercase">THEMASTER</h2>
                <p className="text-text-secondary text-lg font-medium leading-relaxed tracking-wide uppercase text-[10px] tracking-[0.4em]">
                  Version 2.D • Enterprise Intelligence
                </p>
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex gap-4 lg:gap-8 ${m.role === 'user' ? 'justify-end' : ''} animate-in fade-in slide-in-from-bottom-4 duration-500`}>
              {m.role === 'assistant' && (
                <div className="w-11 h-11 rounded-2xl bg-secondary border border-border-color flex-shrink-0 flex items-center justify-center text-xs font-black overflow-hidden shadow-2xl self-start mt-1">
                   <div className="w-full h-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-[10px]">TM</div>
                </div>
              )}
              <div className={`max-w-[90%] lg:max-w-[80%] space-y-4`}>
                <div className={`p-6 rounded-[2rem] shadow-2xl leading-relaxed text-[15px] ${
                  m.role === 'user' 
                    ? 'bg-tertiary text-text-primary border border-border-color rounded-tr-none ml-auto' 
                    : 'bg-secondary/40 text-text-primary border border-border-color rounded-tl-none'
                }`}>
                  {m.role === 'assistant' && m.thought && (
                    <details className="mb-6 group">
                      <summary className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-text-secondary cursor-pointer hover:text-text-primary transition-colors list-none">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500/50 animate-pulse" />
                        Quy trình suy nghĩ
                        <svg className="w-3 h-3 transition-transform group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="6 9 12 15 18 9"></polyline></svg>
                      </summary>
                      <div className="mt-4 pl-4 border-l border-border-color text-text-secondary text-sm font-serif italic leading-relaxed">
                        <MarkdownRenderer content={m.thought} theme={theme} />
                      </div>
                    </details>
                  )}
                  
                  <MarkdownRenderer content={m.content} theme={theme} />
                  
                  {m.role === 'assistant' && (
                    <div className="mt-4 flex items-center gap-4">
                      <div className="flex items-center gap-1">
                        <button className="p-1.5 hover:bg-tertiary rounded-lg text-text-secondary hover:text-emerald-500 transition-colors" title="Helpful">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                        </button>
                        <button className="p-1.5 hover:bg-tertiary rounded-lg text-text-secondary hover:text-red-500 transition-colors" title="Not helpful">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"></path></svg>
                        </button>
                      </div>
                      <button 
                        onClick={() => handleCopy(m.content)}
                        className="text-[10px] font-bold text-text-secondary hover:text-text-primary uppercase tracking-widest transition-colors"
                      >
                        Copy
                      </button>
                    </div>
                  )}
                  
                  {m.role === 'assistant' && m.groundingSources && m.groundingSources.length > 0 && (
                    <div className="mt-8 pt-6 border-t border-border-color">
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-secondary mb-4 flex items-center gap-2">
                        <svg className="w-3 h-3 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                        Nguồn tin đã xác thực
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {m.groundingSources.map((source, sIdx) => (
                          <a 
                            key={sIdx}
                            href={source.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-4 rounded-2xl bg-tertiary/30 border border-border-color hover:bg-tertiary/60 hover:border-blue-500/30 transition-all group flex flex-col gap-2 shadow-sm"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="w-5 h-5 rounded-lg bg-blue-500/10 flex items-center justify-center">
                                  <svg className="w-3 h-3 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-text-secondary truncate max-w-[100px]">
                                  {new URL(source.uri).hostname.replace('www.', '')}
                                </span>
                              </div>
                              <svg className="w-3 h-3 text-text-secondary group-hover:text-blue-400 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                            </div>
                            <span className="text-xs font-bold text-text-secondary line-clamp-1 group-hover:text-text-primary transition-colors">
                              {source.title}
                            </span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex gap-4 lg:gap-8 items-center animate-in fade-in duration-300">
              <div className="w-11 h-11 rounded-2xl bg-secondary border border-border-color flex items-center justify-center shadow-2xl">
                <div className="w-5 h-5 rounded-full border-2 border-t-blue-500 border-border-color animate-spin"></div>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-xs text-text-secondary font-black uppercase tracking-[0.2em] animate-pulse">
                  {mode === AIMode.DEEP ? "Đang phân tích chuyên sâu..." : "Đang xử lý dữ liệu..."}
                </p>
                <button 
                  onClick={handleStop}
                  className="text-[9px] text-red-500/60 hover:text-red-500 font-bold uppercase tracking-widest transition-colors text-left"
                >
                  Dừng tạo phản hồi
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 lg:p-10">
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-600/20 to-indigo-600/20 rounded-[2.5rem] blur-xl opacity-0 group-focus-within:opacity-100 transition duration-500"></div>
              <div className="relative bg-secondary border border-border-color rounded-[2.5rem] shadow-2xl overflow-visible">
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-3 p-4 border-b border-border-color bg-tertiary/20">
                    {attachments.map((att, idx) => (
                      <div key={idx} className="flex items-center gap-3 px-3 py-1.5 rounded-xl bg-tertiary/50 border border-border-color text-[11px] text-text-primary animate-in zoom-in-95 duration-200">
                        <span className="truncate max-w-[120px] font-bold">{att.name}</span>
                        <button onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))} className="text-text-secondary hover:text-red-500 transition-colors">
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="px-6 pt-4">
                  <textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onPaste={handlePaste}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={`Hỏi TheMaster (${t.modes[mode]})`}
                    disabled={isThinking}
                    className="w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 focus:border-none text-[16px] resize-none py-2 max-h-60 min-h-[44px] text-text-primary placeholder-text-secondary font-medium"
                    rows={1}
                  />
                </div>

                <div className={`
                  flex items-center justify-between px-6 py-3 border-t border-border-color bg-tertiary/10
                  ${isThinking ? 'opacity-50 pointer-events-none' : ''}
                `}>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isThinking}
                      className="p-2 hover:bg-tertiary/50 rounded-lg text-text-secondary hover:text-blue-400 transition-all"
                      title="Upload file"
                    >
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />



                    <div className="relative">
                      <button 
                        onClick={() => { setIsToolsMenuOpen(!isToolsMenuOpen); setIsModeMenuOpen(false); }}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${isToolsMenuOpen ? 'bg-tertiary text-blue-400' : 'text-text-secondary hover:bg-tertiary/50 hover:text-text-primary'}`}
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>
                        Công cụ
                      </button>
                      
                      {isToolsMenuOpen && (
                        <div className="absolute bottom-full left-0 mb-4 w-64 bg-secondary border border-border-color rounded-2xl shadow-2xl py-2 animate-in slide-in-from-bottom-2 duration-200 z-50">
                          <p className="px-4 py-2 text-[9px] font-black uppercase tracking-widest text-text-secondary">Specialized Tools</p>
                          <button
                            onClick={() => { setIsPromptBuilderActive(true); setIsToolsMenuOpen(false); }}
                            className="w-full text-left px-4 py-3 text-xs font-bold transition-colors flex items-center gap-3 text-emerald-400 hover:bg-emerald-500/5"
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                            <div className="flex flex-col">
                              <span>Prompt Builder</span>
                              <span className="text-[9px] font-medium text-text-secondary">Cấu trúc hóa yêu cầu</span>
                            </div>
                          </button>
                          <div className="h-px bg-border-color my-1 mx-2" />
                          {[AIMode.CODE, AIMode.MATH, AIMode.TRADING].map(m => (
                            <button
                              key={m}
                              onClick={() => { setMode(m); setIsToolsMenuOpen(false); }}
                              className={`w-full text-left px-4 py-3 text-xs font-bold transition-colors flex items-center justify-between ${mode === m ? 'text-blue-400 bg-blue-500/5' : 'text-text-secondary hover:bg-tertiary hover:text-text-primary'}`}
                            >
                              <div className="flex flex-col">
                                <span>{t.modes[m]}</span>
                                <span className="text-[9px] font-medium text-text-secondary">
                                  {m === AIMode.CODE ? "Lập trình & Phát triển" : m === AIMode.MATH ? "Giải toán & Khoa học" : "Phân tích thị trường"}
                                </span>
                              </div>
                              {mode === m && <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(37,99,235,0.8)]" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => window.open('https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&controls=0&modestbranding=1&rel=0', '_blank')}
                      className="hidden sm:flex items-center gap-3 px-4 py-2 rounded-xl bg-blue-600/10 border border-blue-500/20 hover:bg-blue-600/20 transition-all group"
                    >
                      <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Nâng cấp Pro Free</span>
                      <div className="px-1.5 py-0.5 rounded bg-blue-600 text-[8px] font-black text-white uppercase">Pro</div>
                    </button>

                    <button 
                      onClick={() => setIsEcoMode(!isEcoMode)}
                      className={`hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl border transition-all ${isEcoMode ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : 'bg-tertiary/50 border-border-color text-text-secondary hover:bg-tertiary'}`}
                    >
                      <div className={`w-1.5 h-1.5 rounded-full ${isEcoMode ? 'bg-emerald-500 animate-pulse' : 'bg-text-secondary'}`} />
                      <span className="text-[10px] font-black uppercase tracking-widest">Eco Mode</span>
                    </button>

                    <div className="relative">
                      <button 
                        onClick={() => { setIsModeMenuOpen(!isModeMenuOpen); setIsToolsMenuOpen(false); }}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-tertiary/50 border border-border-color text-[11px] font-bold text-text-primary hover:bg-tertiary transition-all"
                      >
                        {t.modes[mode]}
                        <svg className={`w-3 h-3 transition-transform ${isModeMenuOpen ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="6 9 12 15 18 9"></polyline></svg>
                      </button>

                      {isModeMenuOpen && (
                        <div className="absolute bottom-full right-0 mb-4 w-64 bg-secondary border border-border-color rounded-2xl shadow-2xl py-2 animate-in slide-in-from-bottom-2 duration-200 z-50 overflow-hidden">
                          <p className="px-4 py-2 text-[9px] font-black uppercase tracking-widest text-text-secondary">TheMaster Core v2.D</p>
                          {[AIMode.CHAT, AIMode.FAST, AIMode.DEEP, AIMode.CREATIVE, AIMode.RESEARCH].map(m => (
                            <button
                              key={m}
                              onClick={() => { setMode(m); setIsModeMenuOpen(false); }}
                              className={`w-full text-left px-4 py-3.5 text-xs font-bold transition-colors flex items-center justify-between ${mode === m ? 'text-blue-400 bg-blue-500/5' : 'text-text-secondary hover:bg-tertiary hover:text-text-primary'}`}
                            >
                              <div className="flex flex-col">
                                <span>{t.modes[m]}</span>
                                <span className="text-[9px] font-medium text-text-secondary">
                                  {m === AIMode.FAST ? "Trả lời nhanh & Hiệu quả" : m === AIMode.DEEP ? "Giải quyết các vấn đề phức tạp" : m === AIMode.CREATIVE ? "Sáng tạo & Đột phá" : m === AIMode.RESEARCH ? "Nghiên cứu chuyên sâu & Trích dẫn" : "Trò chuyện thông minh"}
                                </span>
                              </div>
                              {mode === m && <svg className="w-4 h-4 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={handleSend}
                      disabled={!input.trim() || isThinking}
                      className={`
                        p-2.5 rounded-xl transition-all focus:outline-none focus:ring-0
                        ${!input.trim() || isThinking 
                          ? 'text-text-secondary bg-transparent' 
                          : 'text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/20'
                        }
                      `}
                    >
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <p className="text-[9px] text-center text-text-secondary font-black uppercase tracking-[0.3em] opacity-40">
              TheMaster Core v2.D • Enterprise Intelligence
            </p>
          </div>
        </div>
      </main>

      {isPromptBuilderActive && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-secondary border border-border-color w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-8 border-b border-border-color flex items-center justify-between bg-tertiary/20">
              <div>
                <h3 className="text-xl font-black text-text-primary uppercase tracking-tighter">Prompt Builder</h3>
                <p className="text-[10px] text-text-secondary font-bold uppercase tracking-widest mt-1">Thiết kế câu lệnh chuyên nghiệp</p>
              </div>
              <button onClick={() => setIsPromptBuilderActive(false)} className="p-2 hover:bg-tertiary rounded-xl text-text-secondary transition-colors">
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8 space-y-6 no-scrollbar">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-text-secondary uppercase tracking-widest ml-1">Vai trò (Role)</label>
                  <input 
                    type="text" 
                    placeholder="VD: Chuyên gia Python, Bác sĩ tâm lý..."
                    value={promptBuilder.role}
                    onChange={e => setPromptBuilder({...promptBuilder, role: e.target.value})}
                    className="w-full bg-tertiary/50 border border-border-color rounded-2xl px-4 py-3 text-sm focus:border-blue-500/50 outline-none transition-all text-text-primary placeholder-text-secondary"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-text-secondary uppercase tracking-widest ml-1">Bối cảnh (Context)</label>
                  <input 
                    type="text" 
                    placeholder="VD: Đang viết app quản lý kho, Đang buồn..."
                    value={promptBuilder.context}
                    onChange={e => setPromptBuilder({...promptBuilder, context: e.target.value})}
                    className="w-full bg-tertiary/50 border border-border-color rounded-2xl px-4 py-3 text-sm focus:border-blue-500/50 outline-none transition-all text-text-primary placeholder-text-secondary"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-text-secondary uppercase tracking-widest ml-1">Nhiệm vụ chính (Task) *</label>
                <textarea 
                  placeholder="Bạn muốn AI làm gì cụ thể? (Bắt buộc)"
                  value={promptBuilder.task}
                  onChange={e => setPromptBuilder({...promptBuilder, task: e.target.value})}
                  className="w-full bg-tertiary/50 border border-border-color rounded-2xl px-4 py-3 text-sm focus:border-blue-500/50 outline-none transition-all min-h-[120px] resize-none text-text-primary placeholder-text-secondary"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-text-secondary uppercase tracking-widest ml-1">Ràng buộc (Constraints)</label>
                <textarea 
                  placeholder="VD: Không dùng thư viện ngoài, Trả lời ngắn gọn..."
                  value={promptBuilder.constraints}
                  onChange={e => setPromptBuilder({...promptBuilder, constraints: e.target.value})}
                  className="w-full bg-tertiary/50 border border-border-color rounded-2xl px-4 py-3 text-sm focus:border-blue-500/50 outline-none transition-all min-h-[80px] resize-none text-text-primary placeholder-text-secondary"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-text-secondary uppercase tracking-widest ml-1">Định dạng (Format)</label>
                <input 
                  type="text" 
                  placeholder="VD: Bảng so sánh, Code kèm giải thích, Thơ lục bát..."
                  value={promptBuilder.format}
                  onChange={e => setPromptBuilder({...promptBuilder, format: e.target.value})}
                  className="w-full bg-tertiary/50 border border-border-color rounded-2xl px-4 py-3 text-sm focus:border-blue-500/50 outline-none transition-all text-text-primary placeholder-text-secondary"
                />
              </div>
            </div>

            <div className="p-8 border-t border-border-color bg-tertiary/20 flex gap-4">
              <button 
                onClick={() => setIsPromptBuilderActive(false)}
                className="flex-1 py-4 rounded-2xl border border-border-color text-sm font-bold text-text-secondary hover:bg-tertiary transition-all"
              >
                Hủy bỏ
              </button>
              <button 
                onClick={handlePromptBuilderSend}
                disabled={!promptBuilder.task.trim()}
                className="flex-[2] py-4 rounded-2xl bg-blue-600 text-sm font-black text-white hover:bg-blue-500 transition-all shadow-lg shadow-blue-600/20 disabled:opacity-50 disabled:grayscale"
              >
                Tạo & Đưa vào khung chat
              </button>
            </div>
          </div>
        </div>
      )}
      {isUpdatesModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-secondary border border-border-color w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-8 border-b border-border-color flex items-center justify-between bg-tertiary/20">
              <div>
                <h3 className="text-xl font-black text-text-primary uppercase tracking-tighter">Lộ trình phát triển</h3>
                <p className="text-[10px] text-text-secondary font-bold uppercase tracking-widest mt-1">Bình chọn cho tính năng bạn mong đợi nhất</p>
              </div>
              <button onClick={() => setIsUpdatesModalOpen(false)} className="p-2 hover:bg-tertiary rounded-xl text-text-secondary transition-colors">
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8 space-y-4 no-scrollbar">
              {UPCOMING_UPDATES.map((update) => (
                <div key={update.id} className="p-5 rounded-3xl bg-tertiary/20 border border-border-color/50 flex items-center justify-between group hover:bg-tertiary/40 transition-all">
                  <div className="flex-1 pr-4">
                    <h4 className="text-sm font-black text-text-primary uppercase tracking-tight">{update.title}</h4>
                    <p className="text-xs text-text-secondary mt-1">{update.desc}</p>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <button 
                      onClick={() => handleVote(update.id)}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-blue-600/20 active:scale-95"
                    >
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
                      Bình chọn
                    </button>
                    <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">
                      {votes[update.id] || 0} lượt
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-8 border-t border-border-color bg-tertiary/10">
              <p className="text-[9px] text-center text-text-secondary font-bold uppercase tracking-[0.2em]">
                Dữ liệu bình chọn được lưu trữ cục bộ và sẽ được tổng hợp trong các bản cập nhật tiếp theo.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
