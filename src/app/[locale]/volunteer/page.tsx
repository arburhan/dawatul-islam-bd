'use client'
import { useLocale } from 'next-intl';
import { useState, type ComponentType, type SVGProps } from 'react';
import {
    UserIcon,
    EnvelopeIcon,
    PhoneIcon,
    ChatBubbleLeftRightIcon,
    CheckCircleIcon,
    ExclamationCircleIcon,
    HeartIcon,
    CakeIcon,
    MapPinIcon,
    BriefcaseIcon,
    SparklesIcon,
    ClockIcon,
    AcademicCapIcon,
    UserGroupIcon,
    LockClosedIcon,
} from '@heroicons/react/24/outline';
import toast, { Toaster } from 'react-hot-toast';

interface FormData {
    name: string;
    email: string;
    phone: string;
    age: number | '';
    location: string;
    profession: string;
    skills: string;
    availability: string;
    experience: string;
    references?: string;
    message: string;
}

interface FormErrors {
    name?: string;
    email?: string;
    phone?: string;
    age?: string;
    location?: string;
    profession?: string;
    skills?: string;
    availability?: string;
    experience?: string;
}

const EMPTY_FORM: FormData = {
    name: '',
    email: '',
    phone: '',
    age: '',
    location: '',
    profession: '',
    skills: '',
    availability: '',
    experience: '',
    references: '',
    message: '',
};

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

interface FieldProps {
    name: keyof FormData;
    label: string;
    placeholder: string;
    icon?: Icon;
    type?: string;
    required?: boolean;
    multiline?: number; // textarea rows
    wide?: boolean; // span both columns
    value: string | number;
    error?: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
}

function Field({ name, label, placeholder, icon: IconCmp, type = 'text', required = true, multiline, wide, value, error, onChange }: FieldProps) {
    const base = `w-full ${IconCmp ? 'pl-11' : 'pl-4'} pr-10 py-3 border rounded-xl text-gray-900 placeholder-gray-400 bg-white transition focus:outline-none focus:ring-4 ${error
        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
        : 'border-gray-300 focus:border-green-600 focus:ring-green-100'
        }`;
    return (
        <div className={wide ? 'md:col-span-2' : undefined}>
            <label className="block text-sm font-semibold text-gray-700 mb-2" htmlFor={name}>
                {label}
                {required && <span className="text-red-500 ml-1">*</span>}
            </label>
            <div className="relative">
                {multiline ? (
                    <textarea
                        id={name}
                        name={name}
                        value={value}
                        onChange={onChange}
                        rows={multiline}
                        placeholder={placeholder}
                        aria-invalid={Boolean(error)}
                        className={`${base} resize-y`}
                    />
                ) : (
                    <input
                        type={type}
                        id={name}
                        name={name}
                        value={value}
                        onChange={onChange}
                        placeholder={placeholder}
                        aria-invalid={Boolean(error)}
                        {...(type === 'number' ? { min: 10 } : {})}
                        className={base}
                    />
                )}
                {IconCmp && (
                    <IconCmp className={`absolute left-4 ${multiline ? 'top-3.5' : 'top-1/2 -translate-y-1/2'} w-5 h-5 text-gray-400 pointer-events-none`} />
                )}
                {error && (
                    <ExclamationCircleIcon className={`absolute right-3 ${multiline ? 'top-3.5' : 'top-1/2 -translate-y-1/2'} w-5 h-5 text-red-500 pointer-events-none`} />
                )}
            </div>
            {error && <p className="text-red-600 text-sm mt-1.5">{error}</p>}
        </div>
    );
}

function SectionTitle({ step, title }: { step: string; title: string }) {
    return (
        <div className="flex items-center gap-3 mb-5">
            <span className="w-8 h-8 rounded-full bg-green-100 text-green-700 text-sm font-bold flex items-center justify-center shrink-0">
                {step}
            </span>
            <h3 className="text-lg font-semibold text-gray-900 leading-snug">{title}</h3>
        </div>
    );
}

export default function VolunteerPage() {
    const locale = useLocale();
    const t = (en: string, bn: string) => (locale === 'bn' ? bn : en);
    const [form, setForm] = useState<FormData>(EMPTY_FORM);
    const [errors, setErrors] = useState<FormErrors>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);

    const validateForm = (): FormErrors => {
        const newErrors: FormErrors = {};

        if (!form.name.trim()) {
            newErrors.name = t('Name is required', 'নাম আবশ্যক');
        } else if (form.name.trim().length < 2) {
            newErrors.name = t('Name must be at least 2 characters', 'নাম কমপক্ষে ২ অক্ষরের হতে হবে');
        }

        if (!form.email.trim()) {
            newErrors.email = t('Email is required', 'ইমেইল আবশ্যক');
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
            newErrors.email = t('Valid email address required', 'বৈধ ইমেইল ঠিকানা প্রয়োজন');
        }

        if (!form.phone.trim()) {
            newErrors.phone = t('Phone number is required', 'ফোন নম্বর আবশ্যক');
        } else if (!/^[\+]?[0-9\-\(\)\s]{8,}$/.test(form.phone)) {
            newErrors.phone = t('Valid phone number required', 'বৈধ ফোন নম্বর প্রয়োজন');
        }

        if (!form.age || Number(form.age) < 10) {
            newErrors.age = t('Age is required', 'বয়স আবশ্যক');
        }
        if (!form.location.trim()) newErrors.location = t('Location is required', 'ঠিকানা আবশ্যক');
        if (!form.profession.trim()) newErrors.profession = t('Profession is required', 'পেশা আবশ্যক');
        if (!form.skills.trim()) newErrors.skills = t('Skills are required', 'দক্ষতা আবশ্যক');
        if (!form.availability.trim()) newErrors.availability = t('Availability is required', 'উপলব্ধতা আবশ্যক');
        if (!form.experience.trim()) newErrors.experience = t('Experience is required', 'অভিজ্ঞতা আবশ্যক');

        return newErrors;
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setForm({ ...form, [name]: name === 'age' ? Number(value) || '' : value });

        if (errors[name as keyof FormErrors]) {
            setErrors({ ...errors, [name]: undefined });
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const newErrors = validateForm();
        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            // Bring the first invalid field into view
            document.getElementById(Object.keys(newErrors)[0])?.focus();
            return;
        }

        setIsSubmitting(true);
        setErrors({});

        try {
            const res = await fetch('/api/volunteer', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...form,
                    submittedAt: new Date().toISOString()
                })
            });
            const result = await res.json().catch(() => ({}));
            if (!res.ok || !result.success) {
                throw new Error(result.error || 'submit failed');
            }
            toast.success(t('Jazakallah khair! Your data has been saved successfully!', 'জাযাকাল্লাহ খাইর! আপনার তথ্য সফলভাবে সংরক্ষিত হয়েছে!'));
            setIsSubmitted(true);
            setForm(EMPTY_FORM);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
            toast.error(t('An error occurred. Please try again.', 'ত্রুটি ঘটেছে। দয়া করে আবার চেষ্টা করুন।'));
        } finally {
            setIsSubmitting(false);
        }
    };

    const field = (name: keyof FormData & keyof FormErrors | 'references' | 'message') => ({
        name,
        value: form[name] ?? '',
        error: errors[name as keyof FormErrors],
        onChange: handleChange,
    });

    if (isSubmitted) {
        return (
            <section className="bg-gray-50 py-12 lg:py-16 px-4">
                <Toaster position="top-center" />
                <div className="max-w-xl mx-auto bg-white rounded-2xl border border-gray-200 shadow-sm p-8 lg:p-12 text-center flex flex-col items-center gap-4">
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                        <CheckCircleIcon className="w-10 h-10 text-green-600" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900 leading-tight">
                        {t('Thank You!', 'ধন্যবাদ!')}
                    </h1>
                    <p className="text-lg text-gray-600">
                        {t('Your registration was successful. We will contact you soon.', 'আপনার নিবন্ধন সফল হয়েছে। আমরা শীঘ্রই আপনার সাথে যোগাযোগ করব।')}
                    </p>
                    <button
                        onClick={() => setIsSubmitted(false)}
                        className="bg-green-700 text-white px-8 py-3 rounded-xl font-semibold hover:bg-green-800 transition cursor-pointer"
                    >
                        {t('Register Another', 'আরেকটি নিবন্ধন')}
                    </button>
                </div>
            </section>
        );
    }

    return (
        <div className="bg-gray-50">
            <Toaster position="top-center" reverseOrder={false} />

            {/* Hero */}
            <section className="bg-gradient-to-br from-green-800 via-green-700 to-emerald-600 text-white">
                <div className="container-custom py-6 lg:py-8">
                    <div className="max-w-3xl">
                        <h1 className="flex items-center gap-3 text-3xl lg:text-4xl font-bold leading-tight mb-2">
                            <span className="w-10 h-10 bg-white/15 rounded-xl flex items-center justify-center shrink-0">
                                <HeartIcon className="w-6 h-6 text-white" />
                            </span>
                            {t('Volunteer Registration', 'স্বেচ্ছাসেবক নিবন্ধন')}
                        </h1>
                        <p className="text-base lg:text-lg text-green-50 leading-relaxed">
                            {t(
                                'Join us and contribute to the welfare of society. Your small effort can bring big changes.',
                                'আমাদের সাথে যুক্ত হোন এবং সমাজের কল্যাণে অবদান রাখুন। আপনার ছোট প্রচেষ্টা বড় পরিবর্তন আনতে পারে।'
                            )}
                        </p>
                    </div>
                </div>
            </section>

            {/* Form */}
            <section className="container-custom py-8 lg:py-10">
                <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-6 lg:px-10 py-6 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-2xl font-bold text-gray-900 leading-snug">
                            {t('Registration Form', 'নিবন্ধন ফর্ম')}
                        </h2>
                        <p className="text-sm text-gray-500">
                            <span className="text-red-500">*</span> {t('Required', 'আবশ্যক')}
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} noValidate className="p-6 lg:p-10 space-y-10">
                        <div>
                            <SectionTitle step={t('1', '১')} title={t('Personal Information', 'ব্যক্তিগত তথ্য')} />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <Field {...field('name')} label={t('Full Name', 'পূর্ণ নাম')} placeholder={t('Enter your full name', 'আপনার পূর্ণ নাম লিখুন')} icon={UserIcon} />
                                <Field {...field('email')} type="email" label={t('Email Address', 'ইমেইল ঠিকানা')} placeholder={t('Enter your email address', 'আপনার ইমেইল ঠিকানা')} icon={EnvelopeIcon} />
                                <Field {...field('phone')} type="tel" label={t('Phone Number', 'ফোন নম্বর')} placeholder={t('Enter your phone number', 'আপনার ফোন নম্বর')} icon={PhoneIcon} />
                                <Field {...field('age')} type="number" label={t('Age', 'বয়স')} placeholder={t('Your age', 'আপনার বয়স')} icon={CakeIcon} />
                                <Field {...field('location')} label={t('Location', 'ঠিকানা')} placeholder={t('Your location', 'আপনার ঠিকানা')} icon={MapPinIcon} />
                                <Field {...field('profession')} label={t('Profession', 'পেশা')} placeholder={t('Your profession', 'আপনার পেশা')} icon={BriefcaseIcon} />
                            </div>
                        </div>

                        <div>
                            <SectionTitle step={t('2', '২')} title={t('Skills & Experience', 'দক্ষতা ও অভিজ্ঞতা')} />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <Field {...field('skills')} label={t('Skills', 'দক্ষতা')} placeholder={t('Your skills', 'আপনার দক্ষতা')} icon={SparklesIcon} />
                                <Field {...field('availability')} label={t('Availability', 'উপলব্ধতা')} placeholder={t('When are you available?', 'কখন সময় দিতে পারবেন')} icon={ClockIcon} />
                                <Field {...field('experience')} multiline={3} wide label={t('Experience', 'অভিজ্ঞতা')} placeholder={t('Your previous experience', 'আপনার পূর্বের অভিজ্ঞতা')} icon={AcademicCapIcon} />
                                <Field {...field('references')} required={false} wide label={t('References (Optional)', 'রেফারেন্স (ঐচ্ছিক)')} placeholder={t('If any', 'যদি থাকে')} icon={UserGroupIcon} />
                            </div>
                        </div>

                        <div>
                            <SectionTitle step={t('3', '৩')} title={t('Message', 'বার্তা')} />
                            <Field
                                {...field('message')}
                                required={false}
                                multiline={4}
                                label={t('Message (Optional)', 'বার্তা (ঐচ্ছিক)')}
                                placeholder={t(
                                    'Why do you want to be a volunteer? Tell us about your areas of interest...',
                                    'কেন আপনি স্বেচ্ছাসেবক হতে চান? আপনার আগ্রহের ক্ষেত্র সম্পর্কে লিখুন...'
                                )}
                                icon={ChatBubbleLeftRightIcon}
                            />
                        </div>

                        <div className="space-y-4">
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full py-4 px-8 rounded-xl font-bold text-lg text-white bg-green-700 hover:bg-green-800 disabled:bg-gray-400 disabled:cursor-not-allowed transition focus:outline-none focus:ring-4 focus:ring-green-200 cursor-pointer"
                            >
                                {isSubmitting ? (
                                    <span className="flex items-center justify-center">
                                        <span className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin mr-3" />
                                        {t('Submitting...', 'জমা দেওয়া হচ্ছে...')}
                                    </span>
                                ) : (
                                    t('Complete Registration', 'নিবন্ধন সম্পন্ন করুন')
                                )}
                            </button>

                            <p className="flex items-center justify-center gap-2 text-sm text-gray-500 text-center">
                                <LockClosedIcon className="w-4 h-4 shrink-0" />
                                {t(
                                    'Your information will be kept secure and used only for volunteer activities.',
                                    'আপনার তথ্য সুরক্ষিত রাখা হবে এবং শুধুমাত্র স্বেচ্ছাসেবী কার্যক্রমের জন্য ব্যবহৃত হবে।'
                                )}
                            </p>
                        </div>
                    </form>
                </div>
            </section>
        </div>
    );
}
