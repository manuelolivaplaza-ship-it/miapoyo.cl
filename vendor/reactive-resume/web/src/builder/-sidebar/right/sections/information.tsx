// MiApoyo: en lugar del llamado a donar, crédito y enlaces al proyecto original.
import { Button } from "@reactive-resume/ui/components/button";
import { SectionBase } from "../shared/section-base";

export function InformationSectionBuilder() {
	return (
		<SectionBase type="information" className="space-y-3">
			<p className="text-muted-foreground text-sm leading-relaxed">
				Este editor es Reactive Resume, un creador de currículum de código abierto de Amruth Pillai y su comunidad,
				adaptado a MiApoyo. Tu CV se edita en este navegador.
			</p>

			<div className="flex flex-wrap gap-0.5">
				<Button
					size="sm"
					variant="link"
					className="text-xs"
					nativeButton={false}
					render={
						<a href="https://github.com/amruthpillai/reactive-resume" target="_blank" rel="noopener">
							Código fuente de Reactive Resume
						</a>
					}
				/>
				<Button
					size="sm"
					variant="link"
					className="text-xs"
					nativeButton={false}
					render={
						<a href="https://opencollective.com/reactive-resume" target="_blank" rel="noopener">
							Apoyar el proyecto
						</a>
					}
				/>
				<Button
					size="sm"
					variant="link"
					className="text-xs"
					nativeButton={false}
					render={
						<a href="/privacidad" target="_blank" rel="noopener">
							Privacidad en MiApoyo
						</a>
					}
				/>
			</div>
		</SectionBase>
	);
}
