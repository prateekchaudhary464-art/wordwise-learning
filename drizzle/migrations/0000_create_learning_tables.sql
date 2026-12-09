CREATE TABLE public.vocabulary (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  language text NOT NULL,
  word text NOT NULL,
  meaning text NOT NULL,
  example text NOT NULL
);
GRANT SELECT ON public.vocabulary TO anon, authenticated;
GRANT ALL ON public.vocabulary TO service_role;
ALTER TABLE public.vocabulary ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read vocabulary" ON public.vocabulary FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL DEFAULT (auth.uid())::text,
  language text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.sessions TO authenticated;
GRANT ALL ON public.sessions TO service_role;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own sessions read" ON public.sessions FOR SELECT TO authenticated USING (user_id = (auth.uid())::text);
CREATE POLICY "Own sessions insert" ON public.sessions FOR INSERT TO authenticated WITH CHECK (user_id = (auth.uid())::text);

CREATE TABLE public.attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  vocabulary_id uuid NOT NULL REFERENCES public.vocabulary(id) ON DELETE CASCADE,
  answer text NOT NULL,
  correct boolean NOT NULL DEFAULT false
);
GRANT SELECT, INSERT ON public.attempts TO authenticated;
GRANT ALL ON public.attempts TO service_role;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own attempts read" ON public.attempts FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = session_id AND s.user_id = (auth.uid())::text));
CREATE POLICY "Own attempts insert" ON public.attempts FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = session_id AND s.user_id = (auth.uid())::text));

CREATE TABLE public.preferences (
  user_id text PRIMARY KEY DEFAULT (auth.uid())::text,
  daily_goal integer NOT NULL DEFAULT 5
);
GRANT SELECT, INSERT, UPDATE ON public.preferences TO authenticated;
GRANT ALL ON public.preferences TO service_role;
ALTER TABLE public.preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own prefs read" ON public.preferences FOR SELECT TO authenticated USING (user_id = (auth.uid())::text);
CREATE POLICY "Own prefs insert" ON public.preferences FOR INSERT TO authenticated WITH CHECK (user_id = (auth.uid())::text);
CREATE POLICY "Own prefs update" ON public.preferences FOR UPDATE TO authenticated USING (user_id = (auth.uid())::text) WITH CHECK (user_id = (auth.uid())::text);

INSERT INTO public.vocabulary (language, word, meaning, example) VALUES
('Hindi','नमस्ते (namaste)','Hello','नमस्ते, आप कैसे हैं? (Hello, how are you?)'),
('Hindi','धन्यवाद (dhanyavaad)','Thank you','आपकी मदद के लिए धन्यवाद। (Thank you for your help.)'),
('Hindi','पानी (paani)','Water','मुझे पानी चाहिए। (I need water.)'),
('Hindi','खाना (khaana)','Food','खाना बहुत अच्छा है। (The food is very good.)'),
('Hindi','घर (ghar)','House / Home','मेरा घर बड़ा है। (My house is big.)'),
('Hindi','दोस्त (dost)','Friend','वह मेरा दोस्त है। (He is my friend.)'),
('Hindi','किताब (kitaab)','Book','यह मेरी किताब है। (This is my book.)'),
('Hindi','अच्छा (achchha)','Good','आज मौसम अच्छा है। (The weather is good today.)'),
('English','Apple','A round red or green fruit','I eat an apple every day.'),
('English','Happy','Feeling good or glad','She is happy today.'),
('English','Run','To move fast on foot','I run in the park.'),
('English','Big','Large in size','That is a big dog.'),
('English','School','A place where students learn','I go to school by bus.'),
('English','Friend','A person you like and trust','My friend is kind.'),
('Spanish','Hola','Hello','Hola, ¿cómo estás? (Hello, how are you?)'),
('Spanish','Gracias','Thank you','Gracias por tu ayuda. (Thanks for your help.)'),
('Spanish','Agua','Water','Quiero agua, por favor. (I want water, please.)'),
('Spanish','Casa','House','Mi casa es pequeña. (My house is small.)'),
('Spanish','Libro','Book','Leo un libro. (I read a book.)'),
('Spanish','Amigo','Friend','Él es mi amigo. (He is my friend.)'),
('French','Bonjour','Hello / Good morning','Bonjour, ça va ? (Hello, how are you?)'),
('French','Merci','Thank you','Merci beaucoup ! (Thank you very much!)'),
('French','Eau','Water','Je bois de l''eau. (I drink water.)'),
('French','Maison','House','La maison est belle. (The house is beautiful.)'),
('French','Livre','Book','J''aime ce livre. (I like this book.)'),
('French','Ami','Friend','C''est mon ami. (He is my friend.)');

INSERT INTO public.preferences (user_id, daily_goal) VALUES ('student_1', 5);