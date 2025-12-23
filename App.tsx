
import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import OccurrenceForm from './components/OccurrenceForm';
import OccurrenceList from './components/OccurrenceList';
import OccurrenceStats from './components/OccurrenceStats';
import LoginPage from './components/LoginPage';
import { Occurrence, ViewState, User } from './types';
import { GoogleGenAI } from "@google/genai";
import * as XLSX from 'xlsx';

const STORAGE_KEY = 'bombeiros_maritimo_records';
const AUTH_KEY = 'bombeiros_maritimo_auth';

const App: React.FC = () => {
  const [occurrences, setOccurrences] = useState<Occurrence[]>([]);
  const [currentView, setCurrentView] = useState<ViewState>('list');
  const [editingOccurrence, setEditingOccurrence] = useState<Occurrence | null>(null);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  // Load auth and data from localStorage
  useEffect(() => {
    const savedAuth = localStorage.getItem(AUTH_KEY);
    if (savedAuth) {
      setUser(JSON.parse(savedAuth));
    }

    const savedRecords = localStorage.getItem(STORAGE_KEY);
    if (savedRecords) {
      try {
        setOccurrences(JSON.parse(savedRecords));
      } catch (e) {
        console.error("Error loading data", e);
      }
    }
  }, []);

  // Save data to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(occurrences));
  }, [occurrences]);

  const handleLogin = (email: string) => {
    const newUser = { email, isLoggedIn: true };
    setUser(newUser);
    localStorage.setItem(AUTH_KEY, JSON.stringify(newUser));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem(AUTH_KEY);
  };

  const handleAddOccurrence = (occ: Omit<Occurrence, 'id' | 'timestamp'>) => {
    const newOcc: Occurrence = {
      ...occ,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString()
    };
    setOccurrences(prev => [newOcc, ...prev]);
    setCurrentView('list');
  };

  const handleUpdateOccurrence = (occ: Occurrence) => {
    setOccurrences(prev => prev.map(item => item.id === occ.id ? occ : item));
    setEditingOccurrence(null);
    setCurrentView('list');
  };

  const handleDeleteOccurrence = (id: string) => {
    if (window.confirm("Deseja realmente excluir este registro?")) {
      setOccurrences(prev => prev.filter(item => item.id !== id));
    }
  };

  const handleEditClick = (occ: Occurrence) => {
    setEditingOccurrence(occ);
    setCurrentView('edit');
  };

  const handleExportExcel = () => {
    if (occurrences.length === 0) {
      alert("Não há dados para exportar.");
      return;
    }

    // Preparar os dados para o Excel (renomear campos para o usuário)
    const exportData = occurrences.map(occ => ({
      'Data/Hora': new Date(occ.timestamp).toLocaleString('pt-BR'),
      'Nº CIODS': occ.ciodsNumber,
      'Posto': occ.posto,
      'Matrícula Responsável': occ.matricula,
      'Nome da Vítima': occ.nomeVitima,
      'Idade': occ.idade,
      'Sexo': occ.sexo,
      'Telefone': occ.telefone || 'Não informado',
      'Coordenadas': occ.coordenadas
    }));

    // Criar planilha
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ocorrências");

    // Gerar arquivo e baixar
    const dateStr = new Date().toISOString().split('T')[0];
    XLSX.writeFile(workbook, `Ocorrencias_Bombeiros_Maritimo_${dateStr}.xlsx`);
  };

  const generateAISummary = async () => {
    if (occurrences.length === 0) return;
    setIsLoadingAi(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const prompt = `Como um analista de segurança marítima, resuma brevemente (máximo 150 palavras) o padrão destas ocorrências recentes dos bombeiros: ${JSON.stringify(occurrences.slice(0, 10))}. Fale sobre tendências observadas de forma profissional.`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
      });
      
      setAiSummary(response.text || 'Não foi possível gerar o resumo no momento.');
    } catch (error) {
      console.error("AI Error:", error);
      setAiSummary("Erro ao conectar com o serviço de inteligência artificial.");
    } finally {
      setIsLoadingAi(false);
    }
  };

  // Se não estiver logado, mostra apenas a página de login
  if (!user || !user.isLoggedIn) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header 
        currentView={currentView} 
        onNavigate={setCurrentView} 
        onLogout={handleLogout}
        userEmail={user.email}
      />
      
      <main className="flex-grow container mx-auto px-4 py-8 max-w-6xl">
        {currentView === 'list' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-6 rounded-xl shadow-sm border-l-4 border-red-600 gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-800">Painel de Ocorrências</h2>
                <p className="text-gray-500">Logado como: <span className="text-red-600 font-medium">{user.email}</span></p>
              </div>
              <div className="flex gap-2 w-full sm:w-auto">
                <button 
                  onClick={handleExportExcel}
                  className="flex-grow sm:flex-none bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
                  title="Exportar registros para Excel"
                >
                  <i className="fas fa-file-excel"></i> Exportar Excel
                </button>
                <button 
                  onClick={() => setCurrentView('create')}
                  className="flex-grow sm:flex-none bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
                >
                  <i className="fas fa-plus"></i> Novo Registro
                </button>
              </div>
            </div>

            {occurrences.length > 0 && (
               <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="text-red-800 font-bold flex items-center gap-2">
                      <i className="fas fa-robot"></i> Análise de Plantão
                    </h3>
                    {!aiSummary && !isLoadingAi && (
                      <button 
                        onClick={generateAISummary}
                        className="text-xs bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700 transition-colors"
                      >
                        Gerar Insights
                      </button>
                    )}
                  </div>
                  {isLoadingAi ? (
                    <p className="text-red-600 text-sm animate-pulse">Analisando registros...</p>
                  ) : (
                    aiSummary && <p className="text-red-900 text-sm leading-relaxed">{aiSummary}</p>
                  )}
               </div>
            )}

            <OccurrenceList 
              occurrences={occurrences} 
              onEdit={handleEditClick} 
              onDelete={handleDeleteOccurrence} 
            />
          </div>
        )}

        {currentView === 'create' && (
          <OccurrenceForm 
            onSubmit={handleAddOccurrence} 
            onCancel={() => setCurrentView('list')} 
          />
        )}

        {currentView === 'edit' && editingOccurrence && (
          <OccurrenceForm 
            initialData={editingOccurrence}
            onSubmit={handleUpdateOccurrence} 
            onCancel={() => {
              setEditingOccurrence(null);
              setCurrentView('list');
            }} 
          />
        )}

        {currentView === 'stats' && (
          <OccurrenceStats occurrences={occurrences} />
        )}
      </main>

      <footer className="bg-white border-t py-6 mt-auto">
        <div className="container mx-auto px-4 text-center text-gray-400 text-sm">
          &copy; {new Date().getFullYear()} BOMBEIROS MARÍTIMO - REGISTRO DE OCORRÊNCIAS
        </div>
      </footer>
    </div>
  );
};

export default App;
