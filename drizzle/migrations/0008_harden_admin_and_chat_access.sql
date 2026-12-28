-- 1. Admin predicates: caller-only, active unlock, not disabled
CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin')
     AND EXISTS (SELECT 1 FROM public.admin_unlocks u WHERE u.user_id = auth.uid() AND u.expires_at > now())
     AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.is_disabled);
$function$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super(_user_id uuid DEFAULT auth.uid())
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND _user_id IS NOT DISTINCT FROM auth.uid()
     AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role IN ('admin','super_admin'))
     AND EXISTS (SELECT 1 FROM public.admin_unlocks u WHERE u.user_id = auth.uid() AND u.expires_at > now())
     AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.is_disabled);
$function$;

CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid DEFAULT auth.uid())
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND _user_id IS NOT DISTINCT FROM auth.uid()
     AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'super_admin')
     AND EXISTS (SELECT 1 FROM public.admin_unlocks u WHERE u.user_id = auth.uid() AND u.expires_at > now())
     AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.is_disabled);
$function$;

-- 2. A person cannot change their own disabled state
CREATE OR REPLACE FUNCTION public.protect_profile_disabled()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_disabled AND (NEW.user_id = auth.uid() OR NOT public.is_admin_or_super()) THEN
      NEW.is_disabled := false;
    END IF;
  ELSIF NEW.is_disabled IS DISTINCT FROM OLD.is_disabled
        AND (OLD.user_id = auth.uid() OR NOT public.is_admin_or_super()) THEN
    NEW.is_disabled := OLD.is_disabled;
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS profiles_protect_disabled ON public.profiles;
CREATE TRIGGER profiles_protect_disabled BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_disabled();

-- 3. Chat thread membership cannot be changed by ordinary participants
CREATE OR REPLACE FUNCTION public.guard_chat_thread_changes()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN NEW; END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.thread_type IS DISTINCT FROM OLD.thread_type THEN
    RAISE EXCEPTION 'The owner and type of a chat cannot be changed';
  END IF;
  IF NEW.participant_ids IS DISTINCT FROM OLD.participant_ids THEN
    IF OLD.thread_type <> 'group' THEN
      RAISE EXCEPTION 'Members of this chat cannot be changed';
    END IF;
    IF uid <> OLD.owner_id THEN
      RAISE EXCEPTION 'Only the chat owner can change its members';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS chat_threads_guard_changes ON public.chat_threads;
CREATE TRIGGER chat_threads_guard_changes BEFORE UPDATE ON public.chat_threads
  FOR EACH ROW EXECUTE FUNCTION public.guard_chat_thread_changes();

-- 4. Messages: post only as yourself; coach replies only in your own private AI chat
DROP POLICY IF EXISTS "Users can create messages in their chat threads" ON public.chat_messages;
CREATE POLICY "Users can create messages in their chat threads" ON public.chat_messages
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.chat_threads t
    WHERE t.id = chat_messages.thread_id
      AND (
        (chat_messages.sender_role = 'user' AND chat_messages.sender_id = auth.uid()
          AND (t.owner_id = auth.uid() OR auth.uid() = ANY (t.participant_ids)))
        OR
        (chat_messages.sender_role = 'assistant' AND chat_messages.sender_id IS NULL
          AND t.thread_type = 'ai' AND t.owner_id = auth.uid()
          AND t.participant_ids = ARRAY[auth.uid()])
      )
  )
);

CREATE OR REPLACE FUNCTION public.guard_chat_message_changes()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN NEW; END IF;
  IF NEW.sender_role IS DISTINCT FROM OLD.sender_role
     OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.thread_id IS DISTINCT FROM OLD.thread_id THEN
    RAISE EXCEPTION 'The sender of a message cannot be changed';
  END IF;
  IF (NEW.content IS DISTINCT FROM OLD.content
      OR NEW.encrypted_payload IS DISTINCT FROM OLD.encrypted_payload
      OR NEW.attachments IS DISTINCT FROM OLD.attachments)
     AND OLD.sender_id IS DISTINCT FROM uid
     AND NOT (OLD.sender_id IS NULL AND EXISTS (
       SELECT 1 FROM public.chat_threads t
       WHERE t.id = OLD.thread_id AND t.thread_type = 'ai' AND t.owner_id = uid
         AND t.participant_ids = ARRAY[uid])) THEN
    RAISE EXCEPTION 'Only the sender can edit a message';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS chat_messages_guard_changes ON public.chat_messages;
CREATE TRIGGER chat_messages_guard_changes BEFORE UPDATE ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_chat_message_changes();

-- 5. Shared-thread check answers only for the caller
CREATE OR REPLACE FUNCTION public.shares_chat_thread(_a uuid, _b uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND auth.uid() IN (_a, _b) AND EXISTS (
    SELECT 1 FROM public.chat_threads t
    WHERE _a = ANY(t.participant_ids) AND _b = ANY(t.participant_ids)
  );
$function$;

-- 6. Contact search: partial match for existing contacts, exact username for new people
CREATE OR REPLACE FUNCTION public.search_chat_contacts(_query text DEFAULT ''::text)
 RETURNS TABLE(user_id uuid, display_name text, username text, avatar_url text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH q AS (
    SELECT btrim(coalesce(_query, '')) AS raw,
           replace(replace(replace(btrim(coalesce(_query, '')), '\', '\\'), '%', '\%'), '_', '\_') AS esc
  )
  SELECT d.user_id, d.display_name, d.username, d.avatar_url
  FROM public.chat_user_directory d, q
  WHERE auth.uid() IS NOT NULL
    AND d.user_id <> auth.uid()
    AND (
      (
        EXISTS (SELECT 1 FROM public.chat_threads t
                WHERE auth.uid() = ANY(t.participant_ids) AND d.user_id = ANY(t.participant_ids))
        AND (q.raw = '' OR d.display_name ILIKE '%' || q.esc || '%' OR d.username ILIKE '%' || q.esc || '%')
      )
      OR (
        length(ltrim(q.raw, '@')) >= 3
        AND d.username IS NOT NULL
        AND lower(d.username) = lower(ltrim(q.raw, '@'))
      )
    )
  ORDER BY d.display_name ASC
  LIMIT 20;
$function$;