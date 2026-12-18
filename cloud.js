const $=id=>document.getElementById(id);
async function connect(email,password){
 const base="https://www.gstatic.com/firebasejs/11.10.0/firebase-";
 const [app,a,f]=await Promise.all(["app","auth","firestore"].map(k=>import(base+k+".js")));
 const project=app.initializeApp(CONFIG.firebase), auth=a.getAuth(project);
 await a.setPersistence(auth,a.inMemoryPersistence);
 const {user}=await a.signInWithEmailAndPassword(auth,email,password);
 const db=f.getFirestore(project);
 return {user,f,db,logs:f.collection(db,"exams",CONFIG.exam,"events"),logout:()=>a.signOut(auth)};
}
