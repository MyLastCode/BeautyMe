-- 0002_revoke_function_execute.sql
-- Trigger functions must not be callable through the REST API (/rest/v1/rpc/...).
-- handle_new_user is SECURITY DEFINER, so this closes a real hole; the others are tidy-up.
revoke execute on function public.handle_new_user()   from public, anon, authenticated;
revoke execute on function public.log_price_change()  from public, anon, authenticated;
revoke execute on function public.set_updated_at()    from public, anon, authenticated;
