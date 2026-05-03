import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Loader2, Heart, Sparkles, Moon, Sun, Camera, Upload, Send, RefreshCw, ChevronLeft } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { db } from './firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import duaData from './dua_data.json';

// --- Types ---
interface Dua {
  title: string;
  arabic: string;
  translation_en: string;
  translation_ur: string;
  context: string;
  moods: string[];
  source: string;
}

interface AnalysisResult {
  mood: string;
  confidence: number;
  explanation: string;
  recommendation_reason: string;
}

// --- Icons for Moods ---
const moodIcons: Record<string, React.ReactNode> = {
  sad: <Heart className="w-6 h-6 text-blue-500" />,
  anxious: <RefreshCw className="w-6 h-6 text-amber-500" />,
  stressed: <RefreshCw className="w-6 h-6 text-orange-500" />,
  grateful: <Sparkles className="w-6 h-6 text-emerald-500" />,
  happy: <Sun className="w-6 h-6 text-yellow-500" />,
  sick: <Moon className="w-6 h-6 text-indigo-500" />,
  "seeking forgiveness": <Heart className="w-6 h-6 text-purple-500" />,
};

// --- Main App Component ---
export default function App() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
  const [image, setImage] = React.useState<string | null>(null);
  const [text, setText] = React.useState('');
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [result, setResult] = React.useState<AnalysisResult | null>(null);
  const [recommendedDuas, setRecommendedDuas] = React.useState<Dua[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!image && !text) {
      setError("Please provide an image or write how you feel.");
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      const prompt = `
        Act as a compassionate Personal Healing Guide. Analyze the provided image (if any) and text (if any) to detect the user's emotional state.
        
        Classify the mood into exactly one of these categories: [sad, anxious, stressed, grateful, happy, sick, seeking forgiveness].
        
        Return the result strictly in this JSON format:
        {
          "mood": "detected_mood",
          "confidence": 0.0-1.0,
          "explanation": "A short, empathetic sentence about why this mood was detected.",
          "recommendation_reason": "Why these specific categories of duas will help."
        }
        
        If the image is unclear or doesn't show a person, rely more on the text. If multiple people are present, focus on the primary subject or the tone of the text.
        
        User's provided text: "${text || "No text provided"}"
      `;

      const contents: any[] = [{ parts: [{ text: prompt }] }];
      if (image) {
        const base64Data = image.split(",")[1];
        const mimeType = image.split(";")[0].split(":")[1];
        (contents[0].parts as any[]).push({
          inlineData: {
            data: base64Data,
            mimeType: mimeType
          }
        });
      }

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: contents[0]
      });

      const responseText = response.text || "";
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("Failed to parse AI response as JSON");
      }
      
      const analysis: AnalysisResult = JSON.parse(jsonMatch[0]);
      setResult(analysis);

      // Fetch duas matching the mood
      // Try Firestore first, fallback to local
      let matchedDuas: Dua[] = [];
      try {
        const q = query(collection(db, "duas"), where("moods", "array-contains", analysis.mood));
        const snapshot = await getDocs(q);
        matchedDuas = snapshot.docs.map(doc => doc.data() as Dua);
      } catch (e) {
        console.warn("Firestore fetch failed, using local data", e);
      }

      if (matchedDuas.length === 0) {
        matchedDuas = (duaData as Dua[]).filter(d => d.moods.includes(analysis.mood));
      }

      setRecommendedDuas(matchedDuas);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const reset = () => {
    setResult(null);
    setImage(null);
    setText('');
    setRecommendedDuas([]);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#FDFCF8] text-stone-800 font-sans selection:bg-emerald-100">
      {/* Background Decor */}
      <div className="fixed inset-0 pointer-events-none opacity-5 overflow-hidden">
        <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-emerald-500 rounded-full blur-[100px]" />
        <div className="absolute bottom-[-10%] left-[-10%] w-96 h-96 bg-amber-500 rounded-full blur-[100px]" />
      </div>

      <header className="relative z-10 py-8 px-6 max-w-4xl mx-auto flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.4)] group-hover:scale-105 transition-transform">
            <Heart className="text-white w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 group-hover:text-stone-700 transition-colors">Noor <span className="text-emerald-700">Healing</span></h1>
        </div>
        <button 
          onClick={() => {}}
          className="w-10 h-10 bg-white border border-stone-100 rounded-full flex items-center justify-center text-stone-400 hover:text-emerald-600 hover:border-emerald-100 transition-all shadow-sm"
          id="help-button"
        >
          <Search className="w-5 h-5" />
        </button>
      </header>

      <main className="relative z-10 max-w-4xl mx-auto px-6 pb-24">
        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div 
              key="input-screen"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-12 py-12"
            >
              <div className="text-center space-y-4">
                <motion.h2 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className="text-4xl md:text-6xl font-extrabold text-stone-900 tracking-tight"
                >
                  How does your <span className="text-emerald-600">heart</span> feel today?
                </motion.h2>
                <p className="text-stone-500 text-lg max-w-lg mx-auto">
                  Share a reflection or a photo. We'll guide you to a dua that resonates with your emotional state.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-8 items-start">
                {/* Image Section */}
                <div className="space-y-4">
                  <label className="text-xs font-bold uppercase tracking-[0.2em] text-stone-400">Reflection Photo (Optional)</label>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className={`relative aspect-square rounded-[40px] border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center overflow-hidden
                    ${image ? 'border-emerald-500 bg-emerald-50 shadow-2xl shadow-emerald-500/10' : 'border-stone-200 hover:border-emerald-300 hover:bg-stone-50'}`}
                  >
                    {image ? (
                      <img src={image} alt="User reflection" className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <div className="w-20 h-20 bg-stone-100 rounded-full flex items-center justify-center mb-6">
                          <Camera className="w-10 h-10 text-stone-400 transition-transform group-hover:scale-110" />
                        </div>
                        <p className="text-stone-500 font-bold tracking-tight text-lg">Upload a photo</p>
                        <p className="text-stone-400 text-sm mt-1">Capture your current vibe</p>
                      </>
                    )}
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleImageUpload} 
                      className="hidden" 
                      accept="image/*"
                    />
                  </div>
                  {image && (
                    <button 
                      onClick={() => setImage(null)}
                      className="text-sm text-red-500 hover:text-red-600 font-medium flex items-center gap-1 mx-auto"
                    >
                      <RefreshCw className="w-3 h-3" /> Remove Photo
                    </button>
                  )}
                </div>

                {/* Text Section */}
                <div className="space-y-4 h-full flex flex-col">
                  <label className="text-xs font-bold uppercase tracking-[0.2em] text-stone-400">Written Reflection</label>
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Describe your feelings, worries, or gratitude here..."
                    className="flex-1 w-full p-8 rounded-[40px] bg-white border border-stone-100 shadow-sm focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all resize-none text-xl min-h-[300px] leading-relaxed"
                  />
                  <div className="flex gap-2 items-center text-stone-400 text-sm p-2">
                    <Sparkles className="w-4 h-4 text-emerald-500" />
                    <span>AI analysis is private & compassionate</span>
                  </div>
                </div>
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="p-5 bg-red-50 border border-red-100 text-red-600 rounded-3xl text-center font-bold"
                >
                  {error}
                </motion.div>
              )}

              <div className="flex justify-center">
                <motion.button
                  whileHover={{ scale: 1.03, y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleAnalyze}
                  disabled={isAnalyzing}
                  className="px-16 py-6 bg-emerald-600 text-white rounded-full font-bold text-xl shadow-2xl shadow-emerald-200/50 hover:bg-emerald-700 disabled:bg-stone-300 disabled:shadow-none transition-all flex items-center gap-4 group relative overflow-hidden"
                >
                  <motion.div 
                    initial={{ x: '-100%' }}
                    whileHover={{ x: '100%' }}
                    transition={{ duration: 0.8, ease: "easeInOut" }}
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                  />
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-7 h-7 animate-spin" />
                      Seeking Presence...
                    </>
                  ) : (
                    <>
                      Begin Guided Healing
                      <Send className="w-6 h-6 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="results-screen"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="py-12 space-y-12"
            >
              <header className="flex flex-col md:flex-row gap-8 items-start md:items-center">
                <motion.button 
                  whileHover={{ scale: 1.1, rotate: -5 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={reset}
                  className="w-14 h-14 bg-blue-600 text-white rounded-3xl flex items-center justify-center shadow-2xl shadow-blue-200 hover:bg-blue-700 transition-all group"
                  title="Go back"
                >
                  <ChevronLeft className="w-7 h-7 group-hover:-translate-x-1 transition-transform" />
                </motion.button>
                <div className="flex-1 space-y-3">
                  <div className="flex items-center gap-4">
                    <div className="px-5 py-2 bg-emerald-100 text-emerald-800 rounded-full text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2 shadow-sm shadow-emerald-500/10">
                      {moodIcons[result.mood] || <Heart className="w-4 h-4" />}
                      {result.mood}
                    </div>
                    <span className="text-stone-400 text-sm font-bold opacity-60">Confidence Score: {Math.round(result.confidence * 100)}%</span>
                  </div>
                  <h2 className="text-3xl md:text-5xl font-extrabold text-stone-900 leading-tight tracking-tight">{result.explanation}</h2>
                  <p className="text-stone-500 text-xl leading-relaxed font-medium">{result.recommendation_reason}</p>
                </div>
              </header>


              <div className="grid gap-8">
                <h3 className="text-xl font-bold text-stone-900 flex items-center gap-2">
                  <Moon className="w-5 h-5 text-indigo-500" />
                  Recommended Duas for You
                </h3>
                {recommendedDuas.map((dua, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="group bg-white p-8 md:p-12 rounded-[40px] border border-stone-100 shadow-sm hover:shadow-xl hover:shadow-emerald-500/5 transition-all"
                  >
                    <div className="flex flex-col gap-8">
                      <div className="space-y-4">
                        <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600/60 block">{dua.source}</span>
                        <h4 className="text-2xl font-bold text-stone-900 group-hover:text-emerald-700 transition-colors">{dua.title}</h4>
                      </div>
                      
                      <div className="bg-[#FAFAF8] p-8 md:p-12 rounded-3xl space-y-12">
                        <p className="text-4xl md:text-5xl font-arabic leading-[1.8] text-right dir-rtl text-stone-800 font-medium">
                          {dua.arabic}
                        </p>
                        
                        <div className="grid md:grid-cols-2 gap-8 pt-8 border-t border-stone-200/50">
                          <div className="space-y-3">
                            <label className="text-[10px] font-bold uppercase tracking-widest text-stone-400">English Meaning</label>
                            <p className="text-stone-600 font-medium text-lg leading-relaxed italic">{dua.translation_en}</p>
                          </div>
                          <div className="space-y-3 text-right">
                            <label className="text-[10px] font-bold uppercase tracking-widest text-stone-400 block">اردو ترجمہ</label>
                            <p className="text-stone-600 font-medium text-xl leading-relaxed font-urdu dir-rtl">{dua.translation_ur}</p>
                          </div>
                        </div>
                      </div>

                      <div className="p-6 bg-stone-50 rounded-2xl border border-stone-100 flex gap-4 items-start">
                        <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shrink-0 shadow-sm">
                          <Loader2 className="w-5 h-5 text-stone-400" />
                        </div>
                        <p className="text-stone-500 text-sm leading-relaxed">
                          <span className="font-bold text-stone-700">Guide:</span> {dua.context}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="flex justify-center pt-12">
                <button 
                  onClick={reset}
                  className="flex items-center gap-2 text-stone-400 hover:text-stone-900 transition-colors font-medium"
                >
                  <RefreshCw className="w-5 h-5" /> Start a New Reflection
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="relative z-10 py-12 px-6 border-t border-stone-100 text-center space-y-4">
        <div className="flex justify-center gap-6 text-stone-400">
          <Heart className="w-5 h-5 hover:text-red-400 transition-colors cursor-pointer" />
          <Sun className="w-5 h-5 hover:text-yellow-500 transition-colors cursor-pointer" />
          <Moon className="w-5 h-5 hover:text-indigo-500 transition-colors cursor-pointer" />
        </div>
        <p className="text-stone-400 text-sm font-medium italic">"Verily, in the remembrance of Allah do hearts find rest."</p>
      </footer>

      {/* Global Arabic and Urdu fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Noto+Nastaliq+Urdu:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
        
        body {
          font-family: 'Plus Jakarta Sans', sans-serif;
        }
        
        .font-arabic {
          font-family: 'Amiri', serif;
        }
        
        .font-urdu {
          font-family: 'Noto Nastaliq Urdu', serif;
        }

        .dir-rtl {
          direction: rtl;
        }
      `}</style>
    </div>
  );
}
