'use client';

import IntlObject from '@/components/common/IntlObject';
import ImageObject from '@/components/common/ImageObject';
import MissionInk from '@/components/MissionInk';
import { useBuilder } from '@/contexts/BuilderContext';

export default function Mission() {
    const { isEditMode } = useBuilder();

    return (
        <section id="mission" className="mission-section" aria-labelledby="mission-title">
            {/* 한삼 자락이 그리는 궤적 — 춤의 선이 곧 붓의 획이라는 자리.
                예전 정적 배경(black_stroke.png)을 대신한다. 두 테마에서 같은
                소스를 쓰되 블렌드가 뒤집힌다. 장식이라 aria-hidden. */}
            <div className="mission-sky" aria-hidden="true">
                <video
                    className="mission-sky-video"
                    poster="/assets/video/mission-hansam.jpg"
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="metadata"
                >
                    <source src="/assets/video/mission-hansam.webm" type="video/webm" />
                    <source src="/assets/video/mission-hansam.mp4" type="video/mp4" />
                </video>
            </div>

            <div className="mission-shell">
                {/* 사진은 네모 칸이 아니라 붓 자국 안에 담긴다. 옅은 먹 번짐(wash) 위에 붓 자국
                    (brush)이 앉고, 사진은 그 안에서 가장자리가 먹으로 스며든다. 편집 모드에서는
                    연필 버튼이 가려지지 않게 자국을 걷고 사진을 네모 그대로 보여 준다. */}
                <div className="mission-media" aria-hidden="true">
                    <div className="mission-art" data-edit={isEditMode || undefined}>
                        <div className="mission-wash" />
                        <div className="mission-gild" />
                        <div className="mission-ply">
                            <div className="mission-scene">
                                <div className="mission-brush">
                                    <div className="mission-photo">
                                        <ImageObject
                                            keycode="image.mission.photo"
                                            fill
                                            sizes="(max-width: 900px) 100vw, 42vw"
                                            className="mission-image"
                                            containerClassName="mission-media-fill"
                                            fallbackSrc="/assets/images/site/sogo-stage.jpg"
                                            imageStyle={{ objectFit: 'cover', objectPosition: 'center' }}
                                        />
                                    </div>
                                    {/* 겹으로 나눈 사진의 뒤(한지 막)와 앞(사람). MissionInk가 data-layers를
                                        켤 때만 보이고, 그 전에는 위의 사진 한 장이 보인다 */}
                                    <div className="mission-panel"><i /></div>
                                </div>
                                <div className="mission-figure"><i /></div>
                            </div>
                            <MissionInk />
                        </div>
                    </div>
                </div>

                <div className="mission-copy">
                    <p className="mission-eyebrow">
                        <IntlObject keycode="mission.eyebrow" />
                    </p>
                    <h2 id="mission-title" className="mission-title">
                        <IntlObject keycode="mission.quote" />
                    </h2>
                    <div className="mission-body">
                        <IntlObject keycode="mission.body1" returnType="p" />
                        <IntlObject keycode="mission.body2" returnType="p" />
                        <IntlObject keycode="mission.body3" returnType="p" />
                        <IntlObject keycode="mission.body4" returnType="p" />
                        <IntlObject keycode="mission.body5" returnType="p" />
                    </div>
                </div>
            </div>
        </section>
    );
}
