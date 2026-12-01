CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "plpgsql" WITH SCHEMA "pg_catalog";
CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";
--
-- PostgreSQL database dump
--


-- Dumped from database version 17.6
-- Dumped by pg_dump version 18.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'admin',
    'user'
);


--
-- Name: calculate_video_metrics(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.calculate_video_metrics(analysis_id uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
  result jsonb;
  avg_salience numeric;
  visual_clutter numeric;
BEGIN
  SELECT 
    jsonb_build_object(
      'avg_salience', AVG(avg_salience),
      'max_salience', MAX(max_salience),
      'avg_object_density', AVG(object_density),
      'avg_color_variance', AVG(color_variance),
      'total_frames', COUNT(*)
    )
  INTO result
  FROM public.video_frames
  WHERE video_analysis_id = analysis_id;
  
  RETURN result;
END;
$$;


--
-- Name: cleanup_old_analysis_executions(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_analysis_executions() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  DELETE FROM public.analysis_executions
  WHERE status IN ('completed', 'failed')
    AND started_at < (now() - interval '24 hours');
END;
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );
  RETURN NEW;
END;
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


SET default_table_access_method = heap;

--
-- Name: analysis_executions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.analysis_executions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id uuid NOT NULL,
    execution_type text NOT NULL,
    status text NOT NULL,
    step text,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    failed_at timestamp with time zone,
    error_message text,
    retry_count integer DEFAULT 0,
    eye_tracking_result jsonb,
    emotional_analysis_result jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT analysis_executions_execution_type_check CHECK ((execution_type = ANY (ARRAY['eye-tracking'::text, 'emotional-analysis'::text, 'full-pipeline'::text]))),
    CONSTRAINT analysis_executions_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'running'::text, 'completed'::text, 'failed'::text]))),
    CONSTRAINT analysis_executions_step_check CHECK ((step = ANY (ARRAY['eye-tracking'::text, 'emotional-analysis'::text, 'scoring'::text])))
);


--
-- Name: assets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    file_url text NOT NULL,
    file_type text NOT NULL,
    thumbnail_url text,
    tags text[],
    detected_atoms uuid[],
    channel text,
    context text,
    format text,
    ratio text,
    duration integer,
    ai_summary text,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    content_type text,
    detected_elements jsonb DEFAULT '{}'::jsonb,
    brand_elements text[],
    visual_style text
);


--
-- Name: atom_edits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.atom_edits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id uuid NOT NULL,
    atom_id text NOT NULL,
    user_prompt text NOT NULL,
    edited_image_url text,
    constraints jsonb,
    quality_report jsonb,
    version_id text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: atoms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.atoms (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    type text NOT NULL,
    description text,
    tags text[],
    examples text[],
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: campaign_objectives; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaign_objectives (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id uuid NOT NULL,
    objective text NOT NULL,
    weight_adjustments jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT campaign_objectives_objective_check CHECK ((objective = ANY (ARRAY['awareness'::text, 'consideration'::text, 'conversion'::text])))
);


--
-- Name: creative_adjusted_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creative_adjusted_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id uuid NOT NULL,
    target_id uuid,
    base_score_id uuid,
    adjusted_score numeric NOT NULL,
    smash_rate numeric,
    adjustment_factor numeric,
    polarization_boost numeric DEFAULT 0,
    target_vector_impact jsonb DEFAULT '{}'::jsonb,
    explanation text,
    top_contributors jsonb DEFAULT '[]'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: creative_atom_labels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creative_atom_labels (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id uuid NOT NULL,
    zone_id text NOT NULL,
    label text NOT NULL,
    atom_type text NOT NULL,
    corrected_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: creative_base_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creative_base_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id uuid NOT NULL,
    base_score numeric NOT NULL,
    score_breakdown jsonb DEFAULT '{}'::jsonb NOT NULL,
    scoring_version text DEFAULT 'v2.1'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    video_analysis_id uuid
);


--
-- Name: creative_performance; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creative_performance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id uuid NOT NULL,
    ctr numeric,
    vtr numeric,
    conversions integer DEFAULT 0,
    platform text,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: creative_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creative_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    asset_id uuid NOT NULL,
    target_id uuid NOT NULL,
    overall_score integer,
    attention_score integer,
    engagement_score integer,
    conversion_score integer,
    best_practices_score integer,
    target_fit_score integer,
    analysis jsonb,
    recommendations text[],
    strengths text[],
    weaknesses text[],
    predicted_performance text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT creative_scores_attention_score_check CHECK (((attention_score >= 0) AND (attention_score <= 100))),
    CONSTRAINT creative_scores_best_practices_score_check CHECK (((best_practices_score >= 0) AND (best_practices_score <= 100))),
    CONSTRAINT creative_scores_conversion_score_check CHECK (((conversion_score >= 0) AND (conversion_score <= 100))),
    CONSTRAINT creative_scores_engagement_score_check CHECK (((engagement_score >= 0) AND (engagement_score <= 100))),
    CONSTRAINT creative_scores_overall_score_check CHECK (((overall_score >= 0) AND (overall_score <= 100))),
    CONSTRAINT creative_scores_target_fit_score_check CHECK (((target_fit_score >= 0) AND (target_fit_score <= 100)))
);


--
-- Name: creatives; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creatives (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    file_url text NOT NULL,
    file_type text NOT NULL,
    tags text[],
    ai_analysis jsonb,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    overall_score integer,
    score_breakdown jsonb,
    recommendations text[],
    verdict text,
    analyzed_at timestamp with time zone,
    analytical_summary text,
    strategic_interpretation text,
    suggested_platforms text[],
    analyzing_status text,
    suggested_targets jsonb DEFAULT '[]'::jsonb,
    platform_analyses jsonb DEFAULT '{}'::jsonb,
    folder_id uuid,
    campaign_objective text,
    CONSTRAINT creatives_campaign_objective_check CHECK ((campaign_objective = ANY (ARRAY['awareness'::text, 'action'::text, 'brandformance'::text])))
);


--
-- Name: fit_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fit_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    asset_id uuid NOT NULL,
    target_id uuid NOT NULL,
    score integer,
    rationale text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT fit_scores_score_check CHECK (((score >= 0) AND (score <= 100)))
);


--
-- Name: folders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.folders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    color text DEFAULT '#3b82f6'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    client text,
    campaign text,
    platforms text[] DEFAULT '{}'::text[]
);


--
-- Name: fonts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fonts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    file_url text NOT NULL,
    font_family text NOT NULL,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: headlines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.headlines (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    text text NOT NULL,
    font_id uuid,
    font_size integer DEFAULT 24,
    font_weight text DEFAULT 'normal'::text,
    color text DEFAULT '#000000'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: mapping_cxc; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mapping_cxc (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    target_id uuid NOT NULL,
    connection text,
    context text,
    content text,
    priority integer DEFAULT 0,
    notes text,
    recommended_atoms uuid[],
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: platform_checklist_presets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.platform_checklist_presets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    platform text NOT NULL,
    criteria jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_default boolean DEFAULT false,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    email text,
    full_name text,
    avatar_url text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: scoring_calibration_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scoring_calibration_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    calibration_type text NOT NULL,
    weights_before jsonb,
    weights_after jsonb,
    metrics jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: scoring_preset_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scoring_preset_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    preset_id uuid,
    changed_by uuid,
    changes jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: scoring_presets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scoring_presets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    version text DEFAULT '4.0'::text,
    parameters jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_default boolean DEFAULT false,
    gemini_model text DEFAULT 'gemini-2.0-flash-thinking-exp-1219'::text
);


--
-- Name: smash_feedbacks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.smash_feedbacks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id uuid NOT NULL,
    target_id uuid NOT NULL,
    smash boolean NOT NULL,
    confidence numeric DEFAULT 1.0,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: target_creative_matches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.target_creative_matches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    target_id uuid NOT NULL,
    creative_id uuid NOT NULL,
    emotional_match integer,
    affinity_score integer,
    resonance_score integer,
    analysis jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: target_uploads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.target_uploads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    target_id uuid NOT NULL,
    file_name text NOT NULL,
    file_type text NOT NULL,
    file_url text NOT NULL,
    parsed_data jsonb DEFAULT '{}'::jsonb,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    analyzed_at timestamp with time zone
);


--
-- Name: target_vector_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.target_vector_profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    target_id uuid NOT NULL,
    keywords text[] NOT NULL,
    emotional_weights jsonb DEFAULT '{}'::jsonb,
    brand_weights jsonb DEFAULT '{}'::jsonb,
    clarity_weights jsonb DEFAULT '{}'::jsonb,
    cluster_type text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: targets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.targets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    age_range text,
    demographics jsonb,
    psychographics jsonb,
    kpis jsonb,
    converged_data jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    status text DEFAULT 'active'::text,
    uploaded_files jsonb DEFAULT '[]'::jsonb,
    ai_summary text,
    media_consumption jsonb DEFAULT '{}'::jsonb,
    emotional_profile jsonb DEFAULT '{}'::jsonb,
    archetypes jsonb DEFAULT '[]'::jsonb,
    matching_score integer,
    media_coverage integer,
    affinity_index integer,
    campaign text,
    product text,
    visual_preferences jsonb DEFAULT '{}'::jsonb,
    pain_points text[],
    motivations text[],
    psychological_drivers text[],
    accessibility_needs jsonb DEFAULT '{}'::jsonb,
    CONSTRAINT targets_status_check CHECK ((status = ANY (ARRAY['active'::text, 'analyzing'::text, 'archived'::text])))
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role DEFAULT 'user'::public.app_role NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: video_analysis; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_analysis (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id uuid NOT NULL,
    duration_seconds numeric NOT NULL,
    fps_analyzed numeric DEFAULT 1,
    total_frames integer NOT NULL,
    audio_transcript text,
    audio_sentiment jsonb,
    audio_energy_peaks jsonb,
    words_per_second numeric,
    verbal_density_score numeric,
    story_arc jsonb,
    narrative_clarity numeric,
    tonal_coherence numeric,
    visual_audio_sync numeric,
    hook_points jsonb,
    hook_0_2s_visibility numeric,
    logo_dwell numeric,
    brand_object_dwell numeric,
    logo_visibility_timeline jsonb,
    subtitle_readability numeric,
    text_legibility_avg numeric,
    dominant_emotions jsonb,
    emotion_product_alignment numeric,
    safezone_alignment jsonb,
    rhythm_platform_fit jsonb,
    visual_clutter_avg numeric,
    clutter_penalty numeric,
    frame_analysis_summary jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    eye_tracking_metrics jsonb DEFAULT '{}'::jsonb
);


--
-- Name: video_frames; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_frames (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    video_analysis_id uuid NOT NULL,
    frame_index integer NOT NULL,
    "timestamp" numeric NOT NULL,
    heatmap jsonb,
    detected_objects jsonb,
    ocr_text text,
    text_boxes jsonb,
    dominant_colors jsonb,
    color_variance numeric,
    object_density numeric,
    avg_salience numeric,
    max_salience numeric,
    faces jsonb,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: visual_similarity; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visual_similarity (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creative_id_1 uuid NOT NULL,
    creative_id_2 uuid NOT NULL,
    cosine_similarity numeric NOT NULL,
    fatigue_penalty numeric DEFAULT 0,
    detected_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT visual_similarity_check CHECK ((creative_id_1 < creative_id_2))
);


--
-- Name: analysis_executions analysis_executions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.analysis_executions
    ADD CONSTRAINT analysis_executions_pkey PRIMARY KEY (id);


--
-- Name: assets assets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assets
    ADD CONSTRAINT assets_pkey PRIMARY KEY (id);


--
-- Name: atom_edits atom_edits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atom_edits
    ADD CONSTRAINT atom_edits_pkey PRIMARY KEY (id);


--
-- Name: atoms atoms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atoms
    ADD CONSTRAINT atoms_pkey PRIMARY KEY (id);


--
-- Name: campaign_objectives campaign_objectives_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_objectives
    ADD CONSTRAINT campaign_objectives_pkey PRIMARY KEY (id);


--
-- Name: creative_adjusted_scores creative_adjusted_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_adjusted_scores
    ADD CONSTRAINT creative_adjusted_scores_pkey PRIMARY KEY (id);


--
-- Name: creative_atom_labels creative_atom_labels_creative_id_zone_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_atom_labels
    ADD CONSTRAINT creative_atom_labels_creative_id_zone_id_key UNIQUE (creative_id, zone_id);


--
-- Name: creative_atom_labels creative_atom_labels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_atom_labels
    ADD CONSTRAINT creative_atom_labels_pkey PRIMARY KEY (id);


--
-- Name: creative_base_scores creative_base_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_base_scores
    ADD CONSTRAINT creative_base_scores_pkey PRIMARY KEY (id);


--
-- Name: creative_performance creative_performance_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_performance
    ADD CONSTRAINT creative_performance_pkey PRIMARY KEY (id);


--
-- Name: creative_scores creative_scores_asset_id_target_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_scores
    ADD CONSTRAINT creative_scores_asset_id_target_id_key UNIQUE (asset_id, target_id);


--
-- Name: creative_scores creative_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_scores
    ADD CONSTRAINT creative_scores_pkey PRIMARY KEY (id);


--
-- Name: creatives creatives_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creatives
    ADD CONSTRAINT creatives_pkey PRIMARY KEY (id);


--
-- Name: fit_scores fit_scores_asset_id_target_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fit_scores
    ADD CONSTRAINT fit_scores_asset_id_target_id_key UNIQUE (asset_id, target_id);


--
-- Name: fit_scores fit_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fit_scores
    ADD CONSTRAINT fit_scores_pkey PRIMARY KEY (id);


--
-- Name: folders folders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.folders
    ADD CONSTRAINT folders_pkey PRIMARY KEY (id);


--
-- Name: fonts fonts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fonts
    ADD CONSTRAINT fonts_pkey PRIMARY KEY (id);


--
-- Name: headlines headlines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.headlines
    ADD CONSTRAINT headlines_pkey PRIMARY KEY (id);


--
-- Name: mapping_cxc mapping_cxc_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mapping_cxc
    ADD CONSTRAINT mapping_cxc_pkey PRIMARY KEY (id);


--
-- Name: platform_checklist_presets platform_checklist_presets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.platform_checklist_presets
    ADD CONSTRAINT platform_checklist_presets_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: scoring_calibration_logs scoring_calibration_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scoring_calibration_logs
    ADD CONSTRAINT scoring_calibration_logs_pkey PRIMARY KEY (id);


--
-- Name: scoring_preset_logs scoring_preset_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scoring_preset_logs
    ADD CONSTRAINT scoring_preset_logs_pkey PRIMARY KEY (id);


--
-- Name: scoring_presets scoring_presets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scoring_presets
    ADD CONSTRAINT scoring_presets_pkey PRIMARY KEY (id);


--
-- Name: smash_feedbacks smash_feedbacks_creative_id_target_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smash_feedbacks
    ADD CONSTRAINT smash_feedbacks_creative_id_target_id_key UNIQUE (creative_id, target_id);


--
-- Name: smash_feedbacks smash_feedbacks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smash_feedbacks
    ADD CONSTRAINT smash_feedbacks_pkey PRIMARY KEY (id);


--
-- Name: target_creative_matches target_creative_matches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_creative_matches
    ADD CONSTRAINT target_creative_matches_pkey PRIMARY KEY (id);


--
-- Name: target_creative_matches target_creative_matches_target_id_creative_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_creative_matches
    ADD CONSTRAINT target_creative_matches_target_id_creative_id_key UNIQUE (target_id, creative_id);


--
-- Name: target_uploads target_uploads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_uploads
    ADD CONSTRAINT target_uploads_pkey PRIMARY KEY (id);


--
-- Name: target_vector_profiles target_vector_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_vector_profiles
    ADD CONSTRAINT target_vector_profiles_pkey PRIMARY KEY (id);


--
-- Name: target_vector_profiles target_vector_profiles_target_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_vector_profiles
    ADD CONSTRAINT target_vector_profiles_target_id_key UNIQUE (target_id);


--
-- Name: targets targets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.targets
    ADD CONSTRAINT targets_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: video_analysis video_analysis_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_analysis
    ADD CONSTRAINT video_analysis_pkey PRIMARY KEY (id);


--
-- Name: video_frames video_frames_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_frames
    ADD CONSTRAINT video_frames_pkey PRIMARY KEY (id);


--
-- Name: visual_similarity visual_similarity_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visual_similarity
    ADD CONSTRAINT visual_similarity_pkey PRIMARY KEY (id);


--
-- Name: idx_adjusted_scores_creative; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_adjusted_scores_creative ON public.creative_adjusted_scores USING btree (creative_id);


--
-- Name: idx_adjusted_scores_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_adjusted_scores_target ON public.creative_adjusted_scores USING btree (target_id);


--
-- Name: idx_analysis_executions_creative_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_analysis_executions_creative_status ON public.analysis_executions USING btree (creative_id, status);


--
-- Name: idx_analysis_executions_started_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_analysis_executions_started_at ON public.analysis_executions USING btree (started_at);


--
-- Name: idx_atom_edits_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_atom_edits_created_at ON public.atom_edits USING btree (created_at DESC);


--
-- Name: idx_atom_edits_creative; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_atom_edits_creative ON public.atom_edits USING btree (creative_id);


--
-- Name: idx_base_scores_creative; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_base_scores_creative ON public.creative_base_scores USING btree (creative_id);


--
-- Name: idx_creative_base_scores_video_analysis; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_creative_base_scores_video_analysis ON public.creative_base_scores USING btree (video_analysis_id);


--
-- Name: idx_creatives_folder_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_creatives_folder_id ON public.creatives USING btree (folder_id);


--
-- Name: idx_feedbacks_creative_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_feedbacks_creative_target ON public.smash_feedbacks USING btree (creative_id, target_id);


--
-- Name: idx_folders_platforms; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_folders_platforms ON public.folders USING gin (platforms);


--
-- Name: idx_target_profiles_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_target_profiles_target ON public.target_vector_profiles USING btree (target_id);


--
-- Name: idx_video_analysis_creative; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_video_analysis_creative ON public.video_analysis USING btree (creative_id);


--
-- Name: idx_video_analysis_eye_tracking; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_video_analysis_eye_tracking ON public.video_analysis USING gin (eye_tracking_metrics);


--
-- Name: idx_video_frames_analysis; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_video_frames_analysis ON public.video_frames USING btree (video_analysis_id);


--
-- Name: idx_video_frames_timestamp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_video_frames_timestamp ON public.video_frames USING btree ("timestamp");


--
-- Name: analysis_executions update_analysis_executions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_analysis_executions_updated_at BEFORE UPDATE ON public.analysis_executions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: assets update_assets_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_assets_updated_at BEFORE UPDATE ON public.assets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: atom_edits update_atom_edits_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_atom_edits_updated_at BEFORE UPDATE ON public.atom_edits FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: atoms update_atoms_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_atoms_updated_at BEFORE UPDATE ON public.atoms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: creative_atom_labels update_creative_atom_labels_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_creative_atom_labels_updated_at BEFORE UPDATE ON public.creative_atom_labels FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: creative_scores update_creative_scores_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_creative_scores_updated_at BEFORE UPDATE ON public.creative_scores FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: creatives update_creatives_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_creatives_updated_at BEFORE UPDATE ON public.creatives FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: fit_scores update_fit_scores_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_fit_scores_updated_at BEFORE UPDATE ON public.fit_scores FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: folders update_folders_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_folders_updated_at BEFORE UPDATE ON public.folders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: fonts update_fonts_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_fonts_updated_at BEFORE UPDATE ON public.fonts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: headlines update_headlines_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_headlines_updated_at BEFORE UPDATE ON public.headlines FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: mapping_cxc update_mapping_cxc_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_mapping_cxc_updated_at BEFORE UPDATE ON public.mapping_cxc FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: platform_checklist_presets update_platform_checklist_presets_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_platform_checklist_presets_updated_at BEFORE UPDATE ON public.platform_checklist_presets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: profiles update_profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: scoring_presets update_scoring_presets_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_scoring_presets_updated_at BEFORE UPDATE ON public.scoring_presets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: target_creative_matches update_target_creative_matches_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_target_creative_matches_updated_at BEFORE UPDATE ON public.target_creative_matches FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: targets update_targets_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_targets_updated_at BEFORE UPDATE ON public.targets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: video_analysis update_video_analysis_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_video_analysis_updated_at BEFORE UPDATE ON public.video_analysis FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: analysis_executions analysis_executions_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.analysis_executions
    ADD CONSTRAINT analysis_executions_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: assets assets_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assets
    ADD CONSTRAINT assets_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id);


--
-- Name: atom_edits atom_edits_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atom_edits
    ADD CONSTRAINT atom_edits_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: atom_edits atom_edits_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atom_edits
    ADD CONSTRAINT atom_edits_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: campaign_objectives campaign_objectives_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_objectives
    ADD CONSTRAINT campaign_objectives_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: creative_adjusted_scores creative_adjusted_scores_base_score_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_adjusted_scores
    ADD CONSTRAINT creative_adjusted_scores_base_score_id_fkey FOREIGN KEY (base_score_id) REFERENCES public.creative_base_scores(id) ON DELETE CASCADE;


--
-- Name: creative_adjusted_scores creative_adjusted_scores_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_adjusted_scores
    ADD CONSTRAINT creative_adjusted_scores_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: creative_adjusted_scores creative_adjusted_scores_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_adjusted_scores
    ADD CONSTRAINT creative_adjusted_scores_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.targets(id) ON DELETE CASCADE;


--
-- Name: creative_atom_labels creative_atom_labels_corrected_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_atom_labels
    ADD CONSTRAINT creative_atom_labels_corrected_by_fkey FOREIGN KEY (corrected_by) REFERENCES auth.users(id);


--
-- Name: creative_atom_labels creative_atom_labels_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_atom_labels
    ADD CONSTRAINT creative_atom_labels_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: creative_base_scores creative_base_scores_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_base_scores
    ADD CONSTRAINT creative_base_scores_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: creative_base_scores creative_base_scores_video_analysis_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_base_scores
    ADD CONSTRAINT creative_base_scores_video_analysis_id_fkey FOREIGN KEY (video_analysis_id) REFERENCES public.video_analysis(id) ON DELETE SET NULL;


--
-- Name: creative_performance creative_performance_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_performance
    ADD CONSTRAINT creative_performance_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: creative_scores creative_scores_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_scores
    ADD CONSTRAINT creative_scores_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.assets(id) ON DELETE CASCADE;


--
-- Name: creative_scores creative_scores_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creative_scores
    ADD CONSTRAINT creative_scores_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.targets(id) ON DELETE CASCADE;


--
-- Name: creatives creatives_folder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creatives
    ADD CONSTRAINT creatives_folder_id_fkey FOREIGN KEY (folder_id) REFERENCES public.folders(id) ON DELETE SET NULL;


--
-- Name: creatives creatives_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creatives
    ADD CONSTRAINT creatives_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id);


--
-- Name: fit_scores fit_scores_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fit_scores
    ADD CONSTRAINT fit_scores_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.assets(id) ON DELETE CASCADE;


--
-- Name: fit_scores fit_scores_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fit_scores
    ADD CONSTRAINT fit_scores_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.targets(id) ON DELETE CASCADE;


--
-- Name: folders folders_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.folders
    ADD CONSTRAINT folders_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: fonts fonts_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fonts
    ADD CONSTRAINT fonts_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id);


--
-- Name: headlines headlines_font_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.headlines
    ADD CONSTRAINT headlines_font_id_fkey FOREIGN KEY (font_id) REFERENCES public.fonts(id);


--
-- Name: mapping_cxc mapping_cxc_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mapping_cxc
    ADD CONSTRAINT mapping_cxc_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.targets(id) ON DELETE CASCADE;


--
-- Name: platform_checklist_presets platform_checklist_presets_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.platform_checklist_presets
    ADD CONSTRAINT platform_checklist_presets_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: scoring_preset_logs scoring_preset_logs_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scoring_preset_logs
    ADD CONSTRAINT scoring_preset_logs_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES auth.users(id);


--
-- Name: scoring_preset_logs scoring_preset_logs_preset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scoring_preset_logs
    ADD CONSTRAINT scoring_preset_logs_preset_id_fkey FOREIGN KEY (preset_id) REFERENCES public.scoring_presets(id) ON DELETE CASCADE;


--
-- Name: scoring_presets scoring_presets_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scoring_presets
    ADD CONSTRAINT scoring_presets_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: smash_feedbacks smash_feedbacks_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smash_feedbacks
    ADD CONSTRAINT smash_feedbacks_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: smash_feedbacks smash_feedbacks_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smash_feedbacks
    ADD CONSTRAINT smash_feedbacks_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.targets(id) ON DELETE CASCADE;


--
-- Name: target_creative_matches target_creative_matches_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_creative_matches
    ADD CONSTRAINT target_creative_matches_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: target_creative_matches target_creative_matches_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_creative_matches
    ADD CONSTRAINT target_creative_matches_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.targets(id) ON DELETE CASCADE;


--
-- Name: target_uploads target_uploads_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_uploads
    ADD CONSTRAINT target_uploads_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.targets(id) ON DELETE CASCADE;


--
-- Name: target_uploads target_uploads_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_uploads
    ADD CONSTRAINT target_uploads_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id);


--
-- Name: target_vector_profiles target_vector_profiles_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.target_vector_profiles
    ADD CONSTRAINT target_vector_profiles_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.targets(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: video_analysis video_analysis_creative_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_analysis
    ADD CONSTRAINT video_analysis_creative_id_fkey FOREIGN KEY (creative_id) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: video_frames video_frames_video_analysis_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_frames
    ADD CONSTRAINT video_frames_video_analysis_id_fkey FOREIGN KEY (video_analysis_id) REFERENCES public.video_analysis(id) ON DELETE CASCADE;


--
-- Name: visual_similarity visual_similarity_creative_id_1_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visual_similarity
    ADD CONSTRAINT visual_similarity_creative_id_1_fkey FOREIGN KEY (creative_id_1) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: visual_similarity visual_similarity_creative_id_2_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visual_similarity
    ADD CONSTRAINT visual_similarity_creative_id_2_fkey FOREIGN KEY (creative_id_2) REFERENCES public.creatives(id) ON DELETE CASCADE;


--
-- Name: creative_adjusted_scores Admins can manage adjusted scores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage adjusted scores" ON public.creative_adjusted_scores USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_roles Admins can manage all roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage all roles" ON public.user_roles USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: assets Admins can manage assets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage assets" ON public.assets TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: creative_atom_labels Admins can manage atom labels; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage atom labels" ON public.creative_atom_labels USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: atoms Admins can manage atoms; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage atoms" ON public.atoms TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: creative_base_scores Admins can manage base scores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage base scores" ON public.creative_base_scores USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: scoring_calibration_logs Admins can manage calibration logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage calibration logs" ON public.scoring_calibration_logs USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: campaign_objectives Admins can manage campaign objectives; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage campaign objectives" ON public.campaign_objectives USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: platform_checklist_presets Admins can manage checklist presets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage checklist presets" ON public.platform_checklist_presets USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: target_creative_matches Admins can manage creative matches; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage creative matches" ON public.target_creative_matches USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: creative_scores Admins can manage creative scores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage creative scores" ON public.creative_scores TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: analysis_executions Admins can manage executions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage executions" ON public.analysis_executions USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: smash_feedbacks Admins can manage feedbacks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage feedbacks" ON public.smash_feedbacks USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: fit_scores Admins can manage fit scores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage fit scores" ON public.fit_scores TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: folders Admins can manage folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage folders" ON public.folders USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: fonts Admins can manage fonts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage fonts" ON public.fonts USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: headlines Admins can manage headlines; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage headlines" ON public.headlines USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: mapping_cxc Admins can manage mappings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage mappings" ON public.mapping_cxc TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: creative_performance Admins can manage performance; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage performance" ON public.creative_performance USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: scoring_preset_logs Admins can manage preset logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage preset logs" ON public.scoring_preset_logs USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: scoring_presets Admins can manage scoring presets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage scoring presets" ON public.scoring_presets USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: visual_similarity Admins can manage similarity; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage similarity" ON public.visual_similarity USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: target_vector_profiles Admins can manage target profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage target profiles" ON public.target_vector_profiles USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: target_uploads Admins can manage target uploads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage target uploads" ON public.target_uploads USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: targets Admins can manage targets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage targets" ON public.targets TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: creatives Admins have full access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins have full access" ON public.creatives TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: creatives All authenticated users can view creatives; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "All authenticated users can view creatives" ON public.creatives FOR SELECT TO authenticated USING (true);


--
-- Name: assets Assets viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Assets viewable by authenticated users" ON public.assets FOR SELECT TO authenticated USING (true);


--
-- Name: atoms Atoms viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Atoms viewable by authenticated users" ON public.atoms FOR SELECT TO authenticated USING (true);


--
-- Name: creative_adjusted_scores Authenticated users can view adjusted scores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view adjusted scores" ON public.creative_adjusted_scores FOR SELECT USING (true);


--
-- Name: creative_base_scores Authenticated users can view base scores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view base scores" ON public.creative_base_scores FOR SELECT USING (true);


--
-- Name: scoring_calibration_logs Authenticated users can view calibration logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view calibration logs" ON public.scoring_calibration_logs FOR SELECT USING (true);


--
-- Name: campaign_objectives Authenticated users can view campaign objectives; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view campaign objectives" ON public.campaign_objectives FOR SELECT USING (true);


--
-- Name: smash_feedbacks Authenticated users can view feedbacks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view feedbacks" ON public.smash_feedbacks FOR SELECT USING (true);


--
-- Name: creative_performance Authenticated users can view performance; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view performance" ON public.creative_performance FOR SELECT USING (true);


--
-- Name: visual_similarity Authenticated users can view similarity; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view similarity" ON public.visual_similarity FOR SELECT USING (true);


--
-- Name: target_vector_profiles Authenticated users can view target profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view target profiles" ON public.target_vector_profiles FOR SELECT USING (true);


--
-- Name: platform_checklist_presets Checklist presets viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Checklist presets viewable by authenticated users" ON public.platform_checklist_presets FOR SELECT USING (true);


--
-- Name: creative_scores Creative scores viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Creative scores viewable by authenticated users" ON public.creative_scores FOR SELECT TO authenticated USING (true);


--
-- Name: fit_scores Fit scores viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Fit scores viewable by authenticated users" ON public.fit_scores FOR SELECT TO authenticated USING (true);


--
-- Name: folders Folders viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Folders viewable by authenticated users" ON public.folders FOR SELECT USING (true);


--
-- Name: fonts Fonts viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Fonts viewable by authenticated users" ON public.fonts FOR SELECT USING (true);


--
-- Name: headlines Headlines viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Headlines viewable by authenticated users" ON public.headlines FOR SELECT USING (true);


--
-- Name: creative_atom_labels Labels viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Labels viewable by authenticated users" ON public.creative_atom_labels FOR SELECT USING (true);


--
-- Name: mapping_cxc Mappings viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Mappings viewable by authenticated users" ON public.mapping_cxc FOR SELECT TO authenticated USING (true);


--
-- Name: target_creative_matches Matches viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Matches viewable by authenticated users" ON public.target_creative_matches FOR SELECT USING (true);


--
-- Name: scoring_preset_logs Preset logs viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Preset logs viewable by authenticated users" ON public.scoring_preset_logs FOR SELECT USING (true);


--
-- Name: profiles Profiles are viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Profiles are viewable by authenticated users" ON public.profiles FOR SELECT TO authenticated USING (true);


--
-- Name: scoring_presets Scoring presets viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Scoring presets viewable by authenticated users" ON public.scoring_presets FOR SELECT USING (true);


--
-- Name: targets Targets viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Targets viewable by authenticated users" ON public.targets FOR SELECT TO authenticated USING (true);


--
-- Name: target_uploads Uploads viewable by authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Uploads viewable by authenticated users" ON public.target_uploads FOR SELECT USING (true);


--
-- Name: atom_edits Users can create their own atom edits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own atom edits" ON public.atom_edits FOR INSERT TO authenticated WITH CHECK ((created_by = auth.uid()));


--
-- Name: creatives Users can delete own creatives; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own creatives" ON public.creatives FOR DELETE TO authenticated USING ((auth.uid() = uploaded_by));


--
-- Name: atom_edits Users can delete their own atom edits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own atom edits" ON public.atom_edits FOR DELETE TO authenticated USING ((created_by = auth.uid()));


--
-- Name: creatives Users can insert own creatives; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own creatives" ON public.creatives FOR INSERT TO authenticated WITH CHECK ((auth.uid() = uploaded_by));


--
-- Name: video_analysis Users can insert video analysis; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert video analysis" ON public.video_analysis FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: video_frames Users can insert video frames; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert video frames" ON public.video_frames FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: creatives Users can update own creatives; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own creatives" ON public.creatives FOR UPDATE TO authenticated USING ((auth.uid() = uploaded_by)) WITH CHECK ((auth.uid() = uploaded_by));


--
-- Name: atom_edits Users can update their own atom edits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own atom edits" ON public.atom_edits FOR UPDATE TO authenticated USING ((created_by = auth.uid()));


--
-- Name: profiles Users can update their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE TO authenticated USING ((auth.uid() = id));


--
-- Name: video_analysis Users can update video analysis; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update video analysis" ON public.video_analysis FOR UPDATE TO authenticated USING (true);


--
-- Name: analysis_executions Users can view executions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view executions" ON public.analysis_executions FOR SELECT USING (true);


--
-- Name: atom_edits Users can view their own atom edits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own atom edits" ON public.atom_edits FOR SELECT TO authenticated USING ((created_by = auth.uid()));


--
-- Name: user_roles Users can view their own roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own roles" ON public.user_roles FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: video_analysis Users can view video analysis; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view video analysis" ON public.video_analysis FOR SELECT TO authenticated USING (true);


--
-- Name: video_frames Users can view video frames; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view video frames" ON public.video_frames FOR SELECT TO authenticated USING (true);


--
-- Name: analysis_executions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.analysis_executions ENABLE ROW LEVEL SECURITY;

--
-- Name: assets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

--
-- Name: atom_edits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.atom_edits ENABLE ROW LEVEL SECURITY;

--
-- Name: atoms; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.atoms ENABLE ROW LEVEL SECURITY;

--
-- Name: campaign_objectives; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.campaign_objectives ENABLE ROW LEVEL SECURITY;

--
-- Name: creative_adjusted_scores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.creative_adjusted_scores ENABLE ROW LEVEL SECURITY;

--
-- Name: creative_atom_labels; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.creative_atom_labels ENABLE ROW LEVEL SECURITY;

--
-- Name: creative_base_scores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.creative_base_scores ENABLE ROW LEVEL SECURITY;

--
-- Name: creative_performance; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.creative_performance ENABLE ROW LEVEL SECURITY;

--
-- Name: creative_scores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.creative_scores ENABLE ROW LEVEL SECURITY;

--
-- Name: creatives; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.creatives ENABLE ROW LEVEL SECURITY;

--
-- Name: fit_scores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fit_scores ENABLE ROW LEVEL SECURITY;

--
-- Name: folders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;

--
-- Name: fonts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fonts ENABLE ROW LEVEL SECURITY;

--
-- Name: headlines; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.headlines ENABLE ROW LEVEL SECURITY;

--
-- Name: mapping_cxc; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.mapping_cxc ENABLE ROW LEVEL SECURITY;

--
-- Name: platform_checklist_presets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.platform_checklist_presets ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: scoring_calibration_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.scoring_calibration_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: scoring_preset_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.scoring_preset_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: scoring_presets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.scoring_presets ENABLE ROW LEVEL SECURITY;

--
-- Name: smash_feedbacks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.smash_feedbacks ENABLE ROW LEVEL SECURITY;

--
-- Name: target_creative_matches; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.target_creative_matches ENABLE ROW LEVEL SECURITY;

--
-- Name: target_uploads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.target_uploads ENABLE ROW LEVEL SECURITY;

--
-- Name: target_vector_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.target_vector_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: targets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.targets ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: video_analysis; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_analysis ENABLE ROW LEVEL SECURITY;

--
-- Name: video_frames; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_frames ENABLE ROW LEVEL SECURITY;

--
-- Name: visual_similarity; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.visual_similarity ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--


