import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@reactive-resume/utils/style";

const textClassName = cn("fill-transparent font-bold text-3xl leading-none tracking-tight");

type TextMaskEffectProps = {
	text: string;
	duration?: number;
	className?: string;
	"aria-hidden"?: boolean | "true" | "false";
};

export const TextMaskEffect = ({ text, duration = 6, className, "aria-hidden": ariaHidden }: TextMaskEffectProps) => {
	const svgRef = useRef<SVGSVGElement>(null);
	const [cursor, setCursor] = useState({ x: 0, y: 0 });
	const [hovered, setHovered] = useState(false);
	const [maskPosition, setMaskPosition] = useState({ cx: "50%", cy: "50%" });

	useEffect(() => {
		if (svgRef.current && cursor.x !== null && cursor.y !== null) {
			const svgRect = svgRef.current.getBoundingClientRect();
			// MiApoyo: sin tamaño todavía (oculto o sin medir) no hay posición que calcular.
			if (!svgRect.width || !svgRect.height) return;
			const cxPercentage = ((cursor.x - svgRect.left) / svgRect.width) * 100;
			const cyPercentage = ((cursor.y - svgRect.top) / svgRect.height) * 100;

			setMaskPosition({ cx: `${cxPercentage}%`, cy: `${cyPercentage}%` });
		}
	}, [cursor]);

	return (
		<svg
			ref={svgRef}
			width="100%"
			height="100%"
			viewBox="0 0 300 40"
			aria-hidden={ariaHidden}
			aria-label={text}
			className={cn("select-none", className)}
			xmlns="http://www.w3.org/2000/svg"
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
			onMouseMove={(e) => {
				setCursor({ x: e.clientX, y: e.clientY });
			}}
		>
			<defs>
				<linearGradient id="textGradient" gradientUnits="userSpaceOnUse" cx="50%" cy="50%" r="25%">
					{hovered && (
						<>
							{/* MiApoyo: degradado en grises (la paleta del sitio no usa color). */}
							<stop offset="0%" stopColor="#171717" />
							<stop offset="50%" stopColor="#737373" />
							<stop offset="100%" stopColor="#171717" />
						</>
					)}
				</linearGradient>

				<motion.radialGradient
					r="20%"
					id="revealMask"
					animate={maskPosition}
					gradientUnits="userSpaceOnUse"
					initial={{ cx: "50%", cy: "50%" }}
					transition={{ duration: 0, ease: "easeOut" }}
				>
					<stop offset="0%" stopColor="white" />
					<stop offset="100%" stopColor="black" />
				</motion.radialGradient>

				<mask id="textMask">
					<rect x="0" y="0" width="100%" height="100%" fill="url(#revealMask)" />
				</mask>
			</defs>

			<text
				x="50%"
				y="50%"
				strokeWidth="0.3"
				textAnchor="middle"
				dominantBaseline="middle"
				style={{ opacity: hovered ? 0.7 : 0 }}
				className={cn(textClassName, "stroke-zinc-300 dark:stroke-zinc-700")}
			>
				{text}
			</text>

			<motion.text
				x="50%"
				y="50%"
				strokeWidth="0.3"
				textAnchor="middle"
				dominantBaseline="middle"
				transition={{ duration, ease: "easeInOut" }}
				initial={{ strokeDashoffset: 1000, strokeDasharray: 1000 }}
				whileInView={{ strokeDashoffset: 0, strokeDasharray: 1000 }}
				className={cn(textClassName, "stroke-zinc-300 dark:stroke-zinc-700")}
			>
				{text}
			</motion.text>

			<text
				x="50%"
				y="50%"
				strokeWidth="0.3"
				textAnchor="middle"
				mask="url(#textMask)"
				dominantBaseline="middle"
				stroke="url(#textGradient)"
				className={cn(textClassName)}
			>
				{text}
			</text>
		</svg>
	);
};
