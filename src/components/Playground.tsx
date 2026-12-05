import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { Braces, Copy, Download, Layers, PanelRightClose, PanelRightOpen, RotateCcw, Settings2, Share2 } from 'lucide-react';
import { registerPinguer } from '../lib/pinguer-language';
import { actionDescriptions, compilerActions, unavailableReason } from '../lib/compiler';
import { runTerminalCommand, type TerminalEntry } from '../lib/terminal';
import { encodeSnippet, snippetFromHash } from '../lib/share';
import { search, withSitePages, type SearchItem } from '../lib/search';
import { topicFor, topicHref, topics, type Topic } from '../lib/ping';

const MonacoEditor = lazy(() => import('@monaco-editor/react'));
const STORAGE_KEY = 'pinguer-playground-code';
const FONT_KEY = 'pinguer-playground-font';

interface Props { hello: string; fibonacci: string; revision: string }
export default function Playground({ hello, fibonacci, revision }: Props) {
  const [code, setCode] = useState(hello);
  const [monacoReady, setMonacoReady] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [fontSize, setFontSize] = useState(14);
  const [entries, setEntries] = useState<TerminalEntry[]>([{ text: 'Pinguer Playground · the compiler does not run in this browser. Type help for the commands.', kind: 'output' }]);
  const [terminalInput, setTerminalInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [wikiOpen, setWikiOpen] = useState(true);
  const [wikiWidth, setWikiWidth] = useState(35);
  const [terminalHeight, setTerminalHeight] = useState(29);
  const [mobileTab, setMobileTab] = useState<'editor' | 'terminal' | 'docs'>('editor');
  const [wikiQuery, setWikiQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [matches, setMatches] = useState<SearchItem[]>([]);
  const [corpus, setCorpus] = useState<SearchItem[]>([]);
  const [autoAssist, setAutoAssist] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [status, setStatus] = useState('');
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const autoAssistRef = useRef(autoAssist);
  const terminalRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const workRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    autoAssistRef.current = autoAssist;
  }, [autoAssist]);
  useEffect(() => {
    let live = true;
    Promise.all([import('monaco-editor'), import('monaco-editor/editor/editor.worker.js?worker'), import('@monaco-editor/react')]).then(([monaco, worker, editorPackage]) => {
      (globalThis as typeof globalThis & { MonacoEnvironment?: { getWorker(): Worker } }).MonacoEnvironment = {
        getWorker: () => new worker.default()
      };
      editorPackage.loader.config({ monaco });
      if (live) setMonacoReady(true);
    }).catch(() => setStatus('Could not load the local code editor.'));
    return () => { live = false; };
  }, []);
  useEffect(() => {
    try {
      const fromHash = snippetFromHash(location.hash);
      const saved = localStorage.getItem(STORAGE_KEY);
      setCode(fromHash ?? saved ?? hello);
      const size = Number(localStorage.getItem(FONT_KEY));
      if (size >= 11 && size <= 24) setFontSize(size);
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Could not restore saved code.'); }
    const updateTheme = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    fetch('/search-index.json').then(response => response.ok ? response.json() : Promise.reject(new Error('Documentation index unavailable.'))).then(data => setCorpus(withSitePages(data as SearchItem[]))).catch(() => setStatus('Documentation index unavailable.'));
    return () => observer.disconnect();
  }, [hello]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, code); } catch { setStatus('Local storage is unavailable.'); } }, [code]);
  useEffect(() => { terminalRef.current?.scrollTo({ top: terminalRef.current.scrollHeight }); }, [entries]);
  useEffect(() => { setMatches(search(corpus, wikiQuery).slice(0, 8)); }, [corpus, wikiQuery]);
  useEffect(() => {
    const close = (event: MouseEvent) => { if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) setSettingsOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const showTopic = (query: string) => {
    const term = query.trim().toLowerCase();
    setWikiQuery(query);
    setSelectedTopic(topicFor(term));
    setWikiOpen(true);
    if (window.matchMedia('(max-width: 760px)').matches) setMobileTab('docs');
  };
  const onMount: OnMount = (editor) => {
    editorRef.current = editor;
    editor.onDidChangeCursorSelection(() => {
      if (!autoAssistRef.current) return;
      const selection = editor.getSelection();
      if (!selection || selection.isEmpty()) return;
      const selected = editor.getModel()?.getValueInRange(selection).trim();
      if (selected && selected.length <= 40 && /^[\w. ]+$/.test(selected)) showTopic(selected);
    });
    editor.onMouseDown(event => {
      if (!autoAssistRef.current || !event.target.position) return;
      const position = event.target.position;
      const model = editor.getModel();
      const word = model?.getWordAtPosition(position)?.word;
      const character = model?.getValueInRange({ startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: position.column, endColumn: position.column + 1 });
      const topic = word && topics[word.toLowerCase()] ? word : character && topics[character] ? character : null;
      if (topic) showTopic(topic);
    });
  };
  const handleTerminal = () => {
    const input = terminalInput.trim();
    if (!input) return;
    if (input.toLowerCase() === 'clear') setEntries([]);
    else setEntries(previous => [...previous, { kind: 'input', text: '> ' + input }, ...runTerminalCommand(input)]);
    setHistory(previous => [...previous, input].slice(-100));
    setHistoryIndex(history.length + 1);
    setTerminalInput('');
  };
  const download = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'main.pgr';
    anchor.click();
    URL.revokeObjectURL(url);
    setStatus('Downloaded main.pgr.');
  };
  const share = async () => {
    try {
      const encoded = encodeSnippet(code);
      const url = new URL(location.href);
      url.hash = 'code=' + encoded;
      await navigator.clipboard.writeText(url.href);
      setStatus('Share link copied. The code stays in the URL fragment and is not uploaded.');
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Could not copy share link.'); }
  };
  const resize = (orientation: 'horizontal' | 'vertical', event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const move = (pointer: PointerEvent) => {
      if (orientation === 'vertical' && bodyRef.current) {
        const rect = bodyRef.current.getBoundingClientRect();
        setWikiWidth(Math.min(60, Math.max(20, ((rect.right - pointer.clientX) / rect.width) * 100)));
      }
      if (orientation === 'horizontal' && workRef.current) {
        const rect = workRef.current.getBoundingClientRect();
        setTerminalHeight(Math.min(65, Math.max(18, ((rect.bottom - pointer.clientY) / rect.height) * 100)));
      }
    };
    const stop = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', stop); target.removeEventListener('pointercancel', stop); };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', stop);
    target.addEventListener('pointercancel', stop);
  };
  const resizeKey = (orientation: 'horizontal' | 'vertical', event: React.KeyboardEvent<HTMLDivElement>) => {
    if (orientation === 'vertical' && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      setWikiWidth(width => Math.min(60, Math.max(20, width + (event.key === 'ArrowLeft' ? 2 : -2))));
    }
    if (orientation === 'horizontal' && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      setTerminalHeight(height => Math.min(65, Math.max(18, height + (event.key === 'ArrowUp' ? 2 : -2))));
    }
  };

  return <div className="playground">
    <div className="playground-toolbar" role="toolbar" aria-label="Playground tools">
      <select className="examples-select" aria-label="Official examples" defaultValue="" onChange={event => { const choice = event.target.value; if (choice) { setCode(choice === 'hello' ? hello : fibonacci); setStatus('Loaded official ' + choice + ' example.'); event.target.value = ''; } }}>
        <option value="">Examples</option><option value="hello">Hello, Pinguer!</option><option value="fibonacci">Fibonacci</option>
      </select>
      {compilerActions.map(action => <button key={action} type="button" className="tool-button" disabled title={`${actionDescriptions[action].command}: unavailable here. ${unavailableReason}`}>{actionDescriptions[action].label}</button>)}
      <a className="tool-button" href="/explorer/" title="Recorded output of every compiler stage for the official examples"><Layers/>Explorer</a>
      <button className="tool-button" type="button" onClick={() => { setCode(hello); setStatus('Reset to the official Hello example.'); }} title="Reset to official example"><RotateCcw/>Reset</button>
      <button className="tool-button" type="button" onClick={() => void share()} title="Copy a private fragment link"><Share2/>Share</button>
      <div className="toolbar-spacer" />
      <button className="tool-button" type="button" onClick={() => void navigator.clipboard.writeText(code).then(() => setStatus('Code copied.')).catch(() => setStatus('Clipboard unavailable.'))} title="Copy code"><Copy/>Copy</button>
      <button className="tool-button" type="button" onClick={download} title="Download main.pgr"><Download/>Download</button>
      <button className="tool-button" type="button" onClick={() => setWikiOpen(open => !open)} title={wikiOpen ? 'Hide docs panel' : 'Show docs panel'}>{wikiOpen ? <PanelRightClose/> : <PanelRightOpen/>}Docs</button>
      <div ref={settingsRef} style={{ position: 'relative' }}><button className="tool-button" type="button" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(open => !open)} title="Editor settings"><Settings2/>Settings</button>
        {settingsOpen && <div className="settings-popover"><label>Editor font size: {fontSize}px<input type="range" min="11" max="24" value={fontSize} onChange={event => { const size = Number(event.target.value); setFontSize(size); localStorage.setItem(FONT_KEY, String(size)); }} /></label><label className="wiki-options"><input type="checkbox" checked={autoAssist} onChange={event => setAutoAssist(event.target.checked)} />Contextual assistance</label></div>}
      </div>
    </div>
    <div className="mobile-tabs" role="tablist" aria-label="Playground panels">{(['editor', 'terminal', 'docs'] as const).map(tab => <button key={tab} type="button" role="tab" aria-selected={mobileTab === tab} onClick={() => { setMobileTab(tab); if (tab === 'docs') setWikiOpen(true); }}>{tab[0]!.toUpperCase() + tab.slice(1)}</button>)}</div>
    <div className="playground-body" ref={bodyRef}>
      <div className={`work-area ${mobileTab === 'docs' ? 'mobile-hidden' : ''}`} ref={workRef}>
        <section className={`editor-panel ${mobileTab === 'terminal' ? 'mobile-hidden' : ''}`} aria-label="Code editor">
          <div className="panel-title"><span>main.pgr</span><span>Pinguer source</span></div>
          <div className="editor-host">{monacoReady ? <Suspense fallback={<p className="playground-loading">Loading code editor…</p>}>
            <MonacoEditor height="100%" path="main.pgr" language="pinguer" theme={theme === 'dark' ? 'pinguer-dark' : 'pinguer-light'} value={code} beforeMount={registerPinguer} onMount={onMount} onChange={value => setCode(value ?? '')} options={{ fontSize, lineNumbers: 'on', minimap: { enabled: false }, automaticLayout: true, tabSize: 4, insertSpaces: true, bracketPairColorization: { enabled: true }, wordWrap: 'on', scrollBeyondLastLine: false, accessibilitySupport: 'auto', quickSuggestions: { other: true, comments: false, strings: false }, suggestOnTriggerCharacters: true, acceptSuggestionOnEnter: 'on', tabCompletion: 'on', wordBasedSuggestions: 'off', snippetSuggestions: 'inline', suggest: { showWords: false, preview: true } }} />
          </Suspense> : <p className="playground-loading">Loading code editor…</p>}</div>
        </section>
        <div className="splitter horizontal" role="separator" tabIndex={0} aria-label="Resize terminal" aria-orientation="horizontal" onPointerDown={event => resize('horizontal', event)} onKeyDown={event => resizeKey('horizontal', event)} />
        <section className={`terminal-panel ${mobileTab === 'editor' ? 'mobile-hidden' : ''}`} style={{ height: `${terminalHeight}%` }} aria-label="Playground terminal">
          <div className="panel-title"><span>Terminal · Idle</span><span><button type="button" onClick={() => void navigator.clipboard.writeText(entries.map(entry => entry.text).join('\n')).then(() => setStatus('Terminal copied.')).catch(() => setStatus('Clipboard unavailable.'))}>Copy</button><button type="button" onClick={() => setEntries([])}>Clear</button></span></div>
          <div className="terminal-output" ref={terminalRef} role="log" aria-live="polite">{entries.map((entry, index) => <p key={index} className={entry.kind === 'error' ? 'terminal-error' : ''}>{entry.text}</p>)}</div>
          <form className="terminal-prompt" onSubmit={event => { event.preventDefault(); handleTerminal(); }}><span aria-hidden="true">&gt;</span><input value={terminalInput} onChange={event => setTerminalInput(event.target.value)} aria-label="Terminal command" placeholder="Type help" onKeyDown={event => {
            if (event.key === 'ArrowUp') { event.preventDefault(); const i = Math.max(0, historyIndex - 1); setHistoryIndex(i); setTerminalInput(history[i] || ''); }
            if (event.key === 'ArrowDown') { event.preventDefault(); const i = Math.min(history.length, historyIndex + 1); setHistoryIndex(i); setTerminalInput(history[i] || ''); }
          }} /></form>
        </section>
      </div>
      {wikiOpen && <><div className="splitter vertical" role="separator" tabIndex={0} aria-label="Resize documentation" aria-orientation="vertical" onPointerDown={event => resize('vertical', event)} onKeyDown={event => resizeKey('vertical', event)} />
      <aside className={`wiki-panel ${mobileTab !== 'docs' ? 'mobile-hidden' : ''}`} style={{ width: `${wikiWidth}%` }} aria-label="Ping Assistant and documentation">
        <div className="panel-title"><span>Ping · Documentation</span><Braces size={15} aria-hidden="true" /></div>
        <div className="wiki-search"><input type="search" value={wikiQuery} onChange={event => { const value = event.target.value; setWikiQuery(value); setSelectedTopic(topicFor(value)); }} placeholder="Ask Ping or search a keyword..." aria-label="Ask Ping or search a keyword" /><label className="wiki-options"><input type="checkbox" checked={autoAssist} onChange={event => setAutoAssist(event.target.checked)} />Follow editor selection</label></div>
        <div className="wiki-content">
          {selectedTopic ? <><p className="source-tag">Official documentation · {selectedTopic.status}</p><h2>{selectedTopic.title}</h2><p>{selectedTopic.summary}</p>{selectedTopic.code && <pre><code>{selectedTopic.code}</code></pre>}<p><a href={topicHref(selectedTopic)}>Read the full source →</a></p><h3>Related topics</h3><ul>{selectedTopic.related.map(topic => <li key={topic}><button type="button" className="wiki-link" onClick={() => showTopic(topic)}>{topic}</button></li>)}</ul></> :
          wikiQuery ? <><h2>Results for “{wikiQuery}”</h2>{matches.length ? <ul className="wiki-results">{matches.map(item => <li key={item.path}><button type="button" onClick={() => setSelectedTopic({ title: item.title, summary: item.text.slice(0, 330) + (item.text.length > 330 ? '…' : ''), path: item.path, status: 'From the synchronized official source.', related: [] })}>{item.title}</button><span>{item.category}</span><a href={item.href}>Open document</a></li>)}</ul> : <p>No matching official documentation found.</p>}</> :
          <><h2>Ask Ping</h2><p>Search a keyword or select a term in the editor. Ping uses the synchronized public specification and compiler documentation; no code is sent to an external service.</p><p>Try <button className="wiki-link" type="button" onClick={() => showTopic('let')}>let</button>, <button className="wiki-link" type="button" onClick={() => showTopic('runtime traps')}>runtime traps</button>, <button className="wiki-link" type="button" onClick={() => showTopic('PIR')}>PIR</button>, or a diagnostic code such as <button className="wiki-link" type="button" onClick={() => showTopic('P6005')}>P6005</button>.</p><p className="source-tag">Integrated compiler revision {revision.slice(0, 12)}. {unavailableReason}</p></>}
        </div>
      </aside></>}
    </div>
    <span className="live-region" role="status" aria-live="polite">{status}</span>
  </div>;
}
