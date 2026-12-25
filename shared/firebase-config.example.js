/*
 * shared/firebase-config.example.js — MODELO de configuração do Firebase.
 *
 * Como usar (passo a passo completo no README.md da raiz):
 *   1. Crie o projeto no Firebase Console (Authentication, Firestore, Storage).
 *   2. Copie este arquivo para "shared/firebase-config.js" (mesma pasta).
 *   3. No firebase-config.js, troque o null abaixo pelo objeto de configuração
 *      do seu app Web (Firebase Console > Configurações do projeto > Seus apps).
 *   4. Nas páginas (plataforma/ e gestao/), carregue firebase-config.js ANTES
 *      de shared/store.js. Sem esse arquivo (ou com null), o sistema roda em
 *      modo DEMO, salvando no localStorage do navegador.
 *
 * Exemplo do formato esperado (valores fictícios, NÃO são chaves reais):
 *
 *   window.PC_FIREBASE_CONFIG = {
 *     apiKey: "AIza... (chave do seu projeto)",
 *     authDomain: "seu-projeto.firebaseapp.com",
 *     projectId: "seu-projeto",
 *     storageBucket: "seu-projeto.appspot.com",
 *     messagingSenderId: "000000000000",
 *     appId: "1:000000000000:web:xxxxxxxxxxxxxxxxxxxxxx"
 *   };
 *
 * Observação: a apiKey de app Web do Firebase não é um segredo — ela apenas
 * identifica o projeto. Quem protege os dados são as regras em
 * firestore.rules e storage.rules (raiz do repositório). Nunca coloque aqui
 * chaves de conta de serviço (service account) nem senhas.
 */
window.PC_FIREBASE_CONFIG = null;
