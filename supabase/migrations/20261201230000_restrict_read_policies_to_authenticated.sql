-- Read policies that were created without a role list apply to the `public`
-- role, which includes anonymous visitors: anyone holding the publishable key
-- could read these tables without signing in. Their names already say
-- "authenticated users"; this makes the policies match.

ALTER POLICY "Users can view executions" ON public.analysis_executions TO authenticated;
ALTER POLICY "Authenticated users can view analysis presets" ON public.analysis_presets TO authenticated;
ALTER POLICY "Authenticated users can view campaign objectives" ON public.campaign_objectives TO authenticated;
ALTER POLICY "Authenticated users can view adjusted scores" ON public.creative_adjusted_scores TO authenticated;
ALTER POLICY "Labels viewable by authenticated users" ON public.creative_atom_labels TO authenticated;
ALTER POLICY "Authenticated users can view base scores" ON public.creative_base_scores TO authenticated;
ALTER POLICY "Authenticated users can view performance" ON public.creative_performance TO authenticated;
ALTER POLICY "Folders viewable by authenticated users" ON public.folders TO authenticated;
ALTER POLICY "Fonts viewable by authenticated users" ON public.fonts TO authenticated;
ALTER POLICY "Headlines viewable by authenticated users" ON public.headlines TO authenticated;
ALTER POLICY "Checklist presets viewable by authenticated users" ON public.platform_checklist_presets TO authenticated;
ALTER POLICY "Authenticated users can view calibration logs" ON public.scoring_calibration_logs TO authenticated;
ALTER POLICY "Preset logs viewable by authenticated users" ON public.scoring_preset_logs TO authenticated;
ALTER POLICY "Scoring presets viewable by authenticated users" ON public.scoring_presets TO authenticated;
ALTER POLICY "Authenticated users can view feedbacks" ON public.smash_feedbacks TO authenticated;
ALTER POLICY "Matches viewable by authenticated users" ON public.target_creative_matches TO authenticated;
ALTER POLICY "Uploads viewable by authenticated users" ON public.target_uploads TO authenticated;
ALTER POLICY "Authenticated users can view target profiles" ON public.target_vector_profiles TO authenticated;
ALTER POLICY "Authenticated users can view similarity" ON public.visual_similarity TO authenticated;
